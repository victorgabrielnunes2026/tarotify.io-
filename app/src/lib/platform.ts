export const orderStatus: Record<string, string> = {
  pending: "Aguardando confirmação do pagamento",
  paid: "Pagamento aprovado",
  scheduled: "Consulta agendada",
  completed: "Consulta concluída",
  cancelled: "Cancelada",
};
export const paymentStatus: Record<string, string> = {
  pending: "Pendente",
  approved: "Aprovado",
  rejected: "Não identificado · confira a orientação",
  refunded: "Reembolso registrado",
};
export type Order = {
  requested_start?: string | null;
  cart_id?: string | null;
  payment_provider?: "manual_pix" | "mercadopago" | "whatsapp";
  id: string;
  number: number;
  customer_id: string;
  service_id: string;
  service_name: string;
  amount_cents: number;
  base_amount_cents?: number;
  is_emergency?: boolean;
  qr_path?: string | null;
  payment_note?: string;
  duration_minutes: number;
  name: string;
  email: string;
  contact: string;
  questions: string[];
  context: string;
  pix_payload: string;
  beneficiary: string;
  status: string;
  created_at: string;
  receipt_notified_at: string | null;
};
export type Payment = {
  id: string;
  order_id: string;
  amount_cents: number;
  status: string;
  bank_reference: string | null;
  review_note: string;
  reviewed_at: string | null;
  created_at: string;
};
export type Appointment = {
  id: string;
  order_id: string;
  customer_id: string;
  starts_at: string;
  ends_at: string;
  occupied_until: string;
  status: string;
};
export const timezone = "America/Sao_Paulo";
export function deliveryDeadline(confirmedAt: string) {
  return localDate(
    new Date(Date.parse(confirmedAt) + 48 * 3600000).toISOString(),
  );
}
export function localDate(value: string) {
  return new Intl.DateTimeFormat("pt-BR", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}
export function dateKey(value: string) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(value));
}
