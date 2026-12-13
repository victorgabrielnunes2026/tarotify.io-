import { readJson } from "@/lib/request-body";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import { z } from "zod";
import { session, admin } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
const id = z.uuid(),
  text = z.string().trim(),
  date = z.iso.datetime({ offset: true });
import { mercadoPagoReady } from "@/lib/mercadopago";
const schema = z.discriminatedUnion("op", [
  z.object({ op: z.literal("checkout_enabled"), p_enabled: z.boolean() }),
  z.object({
    op: z.literal("checkout_emergency"),
    p_service: id,
    p_enabled: z.boolean(),
  }),
  z.object({ op: z.literal("mail_config"), p_enabled: z.boolean() }),
  z.object({ op: z.literal("mail_retry"), p_id: id }),
  z.object({
    op: z.literal("presentation"),
    p_id: id,
    p_category: text.min(2).max(80),
    p_order: z.number().int().min(0).max(10000),
    p_featured: z.boolean(),
    p_image: text.max(300),
    p_instructions: text.max(2000),
  }),
  z.object({
    op: z.literal("contacts"),
    p_email: z.email().max(254),
    p_instagram: text.max(250),
    p_tiktok: text.max(250),
    p_whatsapp: text.max(15),
  }),
  z.object({
    op: z.literal("profile"),
    p_name: text.min(2).max(120),
    p_contact: text.min(3).max(160),
  }),
  z.object({ op: z.literal("read_notification"), p_id: id }),
  z.object({
    op: z.literal("payment_settings"),
    p_key: text.max(200),
    p_active: z.boolean(),
    p_instructions: text.max(2000),
  }),
  z.object({
    op: z.literal("pix"),
    p_service: id,
    p_payload: text.max(1024),
    p_emergency: text.max(1024),
    p_beneficiary: text.min(2).max(120),
    p_active: z.boolean(),
    p_enabled: z.boolean(),
    p_instructions: text.max(2000),
  }),
  z.object({ op: z.literal("emergency"), p_customer: id, p_service: id }),
  z.object({
    op: z.literal("agenda_limits"),
    p_daily: z.number().int().min(1).max(100),
    p_emergency_lead: z.number().int().min(0).max(720),
  }),
  z.object({
    op: z.literal("exception"),
    p_start: date,
    p_end: date,
    p_reason: text.min(2).max(200),
  }),
  z.object({ op: z.literal("deactivate_exception"), p_id: id }),
  z.object({ op: z.literal("note"), p_order: id, p_body: text.max(5000) }),
  z.object({
    op: z.literal("refund"),
    p_order: id,
    p_amount: z.number().int().positive(),
    p_reference: text.min(8).max(150),
    p_reason: text.min(5).max(2000),
  }),
]);
const rpcs = {
  checkout_enabled: "configure_checkout",
  checkout_emergency: "set_checkout_emergency",
  mail_config: "configure_mail",
  mail_retry: "retry_mail",
  presentation: "save_service_presentation",
  contacts: "save_site_settings",
  profile: "update_customer_profile",
  read_notification: "read_notification",
  payment_settings: "save_payment_settings",
  pix: "configure_pix",
  emergency: "authorize_emergency",
  agenda_limits: "save_agenda_limits",
  exception: "add_availability_exception",
  deactivate_exception: "deactivate_exception",
  note: "save_order_note",
  refund: "record_refund",
};
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const result = schema.safeParse(await readJson(request, 12000));
    if (!result.success) throw new Error("Revise os campos informados.");
    const { op, ...args } = result.data;
    const { client } = await (["profile", "read_notification"].includes(op)
      ? session()
      : admin());
    if (
      op === "checkout_enabled" &&
      result.data.p_enabled &&
      !mercadoPagoReady()
    )
      throw new Error(
        "Configure primeiro as credenciais do Mercado Pago no servidor.",
      );
    const { error } = await client.rpc(rpcs[op], args);
    if (error)
      throw new Error(
        error.code === "P0001"
          ? error.message
          : "Não foi possível salvar. Revise os dados e a configuração.",
      );
    if (
      [
        "contacts",
        "presentation",
        "checkout_emergency",
        "checkout_enabled",
      ].includes(op)
    )
      revalidatePath("/", "layout");
    return NextResponse.json(
      { ok: true },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
