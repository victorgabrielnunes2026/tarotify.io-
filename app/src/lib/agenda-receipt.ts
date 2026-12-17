import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localDate } from "./platform";

export function receiptLink(phone: string, number: number, start: string) {
  if (!/^55\d{10,11}$/.test(phone)) return null;
  const message =
    "Tarotify · Agendamento confirmado\nPedido #" +
    number +
    "\n" +
    localDate(start) +
    " (Brasília)\nEntrega por foto e áudio.";
  return "https://wa.me/" + phone + "?text=" + encodeURIComponent(message);
}
export function automaticReceipts() {
  return (
    process.env.AGENDA_WHATSAPP_ENABLED === "true" &&
    /^\d+$/.test(process.env.AGENDA_WHATSAPP_PHONE_ID || "") &&
    !!process.env.AGENDA_WHATSAPP_TOKEN &&
    /^[a-z0-9_]+$/.test(process.env.AGENDA_WHATSAPP_TEMPLATE || "")
  );
}

export async function sendAgendaReceipt(db: SupabaseClient, id: string) {
  if (!automaticReceipts()) return;
  const [{ data: target }, { data: ap }] = await Promise.all([
    db.from("agenda_destination").select("phone").single(),
    db
      .from("appointments")
      .select("starts_at,orders!inner(number)")
      .eq("id", id)
      .eq("status", "scheduled")
      .single(),
  ]);
  const order = Array.isArray(ap?.orders) ? ap.orders[0] : ap?.orders;
  if (
    !order ||
    !target ||
    !ap ||
    !receiptLink(target.phone, order.number, ap.starts_at)
  )
    return;
  const mark = (state: string) =>
    db.rpc("mark_agenda_receipt", { p_id: id, p_state: state });
  if ((await mark("sending")).data !== true) return;
  let state = "uncertain";
  try {
    const response = await fetch(
      "https://graph.facebook.com/v27.0/" +
        process.env.AGENDA_WHATSAPP_PHONE_ID +
        "/messages",
      {
        method: "POST",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
        headers: {
          "Content-Type": "application/json",
          Authorization: "Bearer " + process.env.AGENDA_WHATSAPP_TOKEN,
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          to: target.phone,
          type: "template",
          template: {
            name: process.env.AGENDA_WHATSAPP_TEMPLATE,
            language: { code: "pt_BR" },
            components: [
              {
                type: "body",
                parameters: [
                  { type: "text", text: String(order.number) },
                  { type: "text", text: localDate(ap.starts_at) },
                ],
              },
            ],
          },
        }),
      },
    );
    if (response.ok && (await response.json())?.messages?.[0]?.id)
      state = "accepted";
    else if (response.status >= 400 && response.status < 500) state = "failed";
  } catch {
    /* Resposta ambígua. Não repita o envio automaticamente. */
  }
  await mark(state);
}
