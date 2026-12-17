import { sendAgendaReceipt } from "@/lib/agenda-receipt";
import { readJson } from "@/lib/request-body";
import { NextResponse } from "next/server";
import { session, admin } from "@/lib/supabase/server";
import { actionSchema } from "@/lib/validation";
import { checkOrigin, hashToken, newToken } from "@/lib/security";
import { revalidatePath } from "next/cache";
import { mercadoPagoReady } from "@/lib/mercadopago";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const parsed = actionSchema.safeParse(await readJson(request, 1_200_000));
    if (!parsed.success)
      return NextResponse.json(
        { error: "Revise os campos informados." },
        { status: 400 },
      );
    const a = parsed.data;
    const customerActions = [
      "order",
      "cart",
      "receipt",
      "request_change",
      "slots",
      "book",
      "privacy",
      "customer_link",
    ];
    const { client } = await (customerActions.includes(a.action)
      ? session()
      : admin());
    let rpc = "";
    let args: Record<string, unknown> = {};
    let token = "";
    switch (a.action) {
      case "cart":
      case "order":
        if (!mercadoPagoReady())
          throw new Error(
            "O checkout está em configuração. Fale por e-mail ou redes sociais.",
          );
        rpc = "place_requested_checkout";
        args = {
          p_items:
            a.action === "cart"
              ? a.items
              : [
                  {
                    service: a.service,
                    questions: a.questions,
                    context: a.context,
                    start: a.start,
                  },
                ],
          p_name: a.name,
          p_contact: a.contact,
          p_key: a.key,
          p_accepted: a.accepted,
          p_emergency: a.action === "order" && a.emergency,
        };
        break;
      case "request_change":
        rpc = "change_requested_start";
        args = { p_order: a.order, p_start: a.start };
        break;
      case "confirm_request":
        rpc = "confirm_requested_start";
        args = { p_order: a.order, p_start: a.start };
        break;
      case "receipt":
        rpc = "notify_receipt";
        args = { p_order: a.order };
        break;
      case "review":
        rpc = "review_payment";
        args = {
          p_order: a.order,
          p_approve: a.approve,
          p_reference: a.reference,
          p_note: a.note,
        };
        break;
      case "link":
        token = newToken();
        rpc = "issue_booking_token";
        args = { p_order: a.order, p_hash: hashToken(token) };
        break;
      case "customer_link":
        token = newToken();
        rpc = "customer_booking_link";
        args = { p_order: a.order, p_hash: hashToken(token) };
        break;
      case "slots":
        rpc = "available_slots";
        args = {
          p_order: a.order,
          p_hash: hashToken(a.token),
          p_month: a.month,
        };
        break;
      case "book":
        rpc = "book_appointment";
        args = {
          p_order: a.order,
          p_hash: hashToken(a.token),
          p_start: a.start,
        };
        break;
      case "reschedule":
        rpc = "admin_reschedule";
        args = { p_order: a.order, p_start: a.start };
        break;
      case "cancel":
        rpc = "cancel_order";
        args = { p_order: a.order, p_note: a.note };
        break;
      case "complete":
        rpc = "complete_order";
        args = { p_order: a.order };
        break;
      case "service":
        rpc = "save_service";
        args = {
          p_id: a.id,
          p_slug: a.slug,
          p_name: a.name,
          p_description: a.description,
          p_price: a.price,
          p_duration: a.duration,
          p_questions: a.questions,
          p_active: a.active,
          p_pix: a.pix,
          p_beneficiary: a.beneficiary,
        };
        break;
      case "availability":
        rpc = "save_availability";
        args = {
          p_id: a.id,
          p_weekday: a.weekday,
          p_start: a.start,
          p_end: a.end,
          p_active: a.active,
        };
        break;
      case "settings":
        rpc = "save_settings";
        args = {
          p_buffer: a.buffer,
          p_step: a.step,
          p_lead: a.lead,
          p_horizon: a.horizon,
          p_reschedule: a.reschedule,
          p_max: a.max,
        };
        break;
      case "block":
        rpc = "add_block";
        args = { p_start: a.start, p_end: a.end, p_reason: a.reason };
        break;
      case "unblock":
        rpc = "remove_block";
        args = { p_id: a.id };
        break;
      case "privacy":
        rpc = "request_privacy";
        args = { p_kind: a.kind, p_message: a.message };
        break;
      case "resolve":
        rpc = "resolve_privacy";
        args = { p_id: a.id };
        break;
    }
    const { data, error } = await client.rpc(rpc, args);
    if (error) {
      const safe = /^(P0001|23505|23P01)$/.test(error.code);
      return NextResponse.json(
        {
          error:
            error.code === "23505"
              ? "Registro já utilizado. Confira a referência ou os dados."
              : error.code === "23P01"
                ? "Este horário acabou de ser reservado. Escolha outro."
                : safe
                  ? error.message
                  : "Não foi possível concluir. Confira os dados e tente novamente.",
        },
        { status: 400 },
      );
    }
    if (
      (a.action === "confirm_request" || a.action === "reschedule") &&
      typeof data === "string"
    ) {
      // O compromisso já foi gravado. Falha no WhatsApp nunca desfaz a reserva.
      await sendAgendaReceipt(client, data).catch(() => undefined);
    }
    if (a.action === "service") {
      revalidatePath("/", "layout");
    } else if (a.action !== "slots") {
      revalidatePath("/conta");
      revalidatePath("/admin");
    }
    return NextResponse.json(
      {
        data,
        ...(a.action === "link" || a.action === "customer_link"
          ? {
              url: `${process.env.NEXT_PUBLIC_APP_URL || "https://tarotify.site"}/agendar/${a.order}#${token}`,
            }
          : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "Não foi possível concluir." },
      { status: 400, headers: { "Cache-Control": "no-store" } },
    );
  }
}
