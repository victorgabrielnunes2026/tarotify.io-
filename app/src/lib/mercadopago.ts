import "server-only";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import {
  checkoutUrl,
  validatePayment,
  financialDetails,
} from "./mercadopago-validation";

export function mercadoPagoReady() {
  return (
    process.env.MERCADOPAGO_ENABLED === "true" &&
    ["test", "production"].includes(process.env.MERCADOPAGO_MODE || "") &&
    Boolean(
      process.env.MERCADOPAGO_ACCESS_TOKEN &&
      process.env.MERCADOPAGO_WEBHOOK_SECRET &&
      process.env.MERCADOPAGO_COLLECTOR_ID &&
      process.env.SUPABASE_SECRET_KEY,
    )
  );
}
function config() {
  if (!mercadoPagoReady())
    throw new Error(
      "O pagamento está em configuração. Fale com a Tarotify por e-mail ou redes sociais.",
    );
  const origin = new URL(process.env.NEXT_PUBLIC_APP_URL!);
  if (origin.protocol !== "https:" || origin.username || origin.password)
    throw new Error("Origem de pagamento inválida.");
  return {
    origin: origin.origin,
    token: process.env.MERCADOPAGO_ACCESS_TOKEN!,
    collector: process.env.MERCADOPAGO_COLLECTOR_ID!,
    live: process.env.MERCADOPAGO_MODE === "production",
  };
}
function backend() {
  config();
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SECRET_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
async function mp(path: string, init?: RequestInit) {
  const cfg = config();
  const res = await fetch(`https://api.mercadopago.com${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${cfg.token}`,
      "Content-Type": "application/json",
      ...init?.headers,
    },
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok)
    throw new Error("Mercado Pago indisponível. Tente novamente mais tarde.");
  return res.json();
}
export async function createCheckout(orderId: string, customerId: string) {
  const cfg = config();
  const db = backend();
  const claim = randomUUID();
  const { data: order, error } = await db.rpc("claim_mp_checkout", {
    p_order: orderId,
    p_customer: customerId,
    p_claim: claim,
    p_collector: cfg.collector,
    p_live: cfg.live,
  });
  if (error || !order)
    throw new Error(
      "Este pedido não pode iniciar um pagamento. Atualize a página ou contate a Tarotify.",
    );
  if (order.checkout_url) return checkoutUrl(order.checkout_url, cfg.live);
  // A single DB claim prevents concurrent preferences. Ambiguous HTTP failures stay locked
  // for reconciliation; never create another charge blindly after a timeout.
  const returnUrl = `${cfg.origin}/conta/pedidos/${orderId}`;
  const preference = await mp("/checkout/preferences", {
    method: "POST",
    headers: { "X-Idempotency-Key": orderId },
    body: JSON.stringify({
      items: order.items ?? [
        {
          id: order.service_id,
          title: `Tarotify — ${order.service_name}`,
          quantity: 1,
          currency_id: "BRL",
          unit_price: order.amount_cents / 100,
        },
      ],
      external_reference: orderId,
      metadata: { tarotify_order_id: orderId },
      back_urls: { success: returnUrl, pending: returnUrl, failure: returnUrl },
      auto_return: "approved",
      notification_url: `${cfg.origin}/api/payments/mercadopago/webhook?source_news=webhooks`,
      expires: true,
      expiration_date_to: new Date(Date.now() + 24 * 3600_000).toISOString(),
      // The hosted checkout offers eligible Pix, credit and debit methods.
      // Do not prefer a method, exclude card brands or accept payment data here.
      payment_methods: { installments: 1 },
    }),
  });
  if (
    String(preference.collector_id) !== cfg.collector ||
    preference.external_reference !== orderId ||
    typeof preference.id !== "string"
  )
    throw new Error("Checkout não validado. Contate a Tarotify.");
  const url = checkoutUrl(
    cfg.live ? preference.init_point : preference.sandbox_init_point,
    cfg.live,
  );
  if (new URL(url).searchParams.get("pref_id") !== preference.id)
    throw new Error("Checkout não validado.");
  const { error: saved } = await db.rpc("save_mp_checkout", {
    p_order: orderId,
    p_claim: claim,
    p_preference: preference.id,
    p_url: url,
  });
  if (saved)
    throw new Error(
      "Checkout em conferência. Atualize a página ou contate a Tarotify.",
    );
  return url;
}

export async function reconcilePayment(id: string) {
  const cfg = config();
  const raw = await mp(`/v1/payments/${id}`);
  const payment = validatePayment(raw, id, cfg.collector, cfg.live);
  const details = financialDetails(raw);
  const { error } = await backend().rpc("apply_mp_finance", {
    p_approved: details.approved,
    p_method: details.method,
    p_fees: details.fee,
    p_order: payment.external_reference,
    p_payment: payment.id,
    p_collector: payment.collector_id,
    p_live: payment.live_mode,
    p_amount: Math.round(payment.transaction_amount * 100),
    p_refunded: Math.round(payment.transaction_amount_refunded * 100),
    p_status: payment.status,
    p_updated: payment.date_last_updated,
  });
  if (error) throw new Error("Não foi possível conciliar o pagamento.");
}

type CheckoutItem = {
  id: string;
  quantity: number;
  unit_price: number;
  currency_id: string;
};
function itemSignature(items: CheckoutItem[]) {
  return JSON.stringify(
    items
      .map((item) => [
        item.id,
        item.quantity,
        item.currency_id,
        Math.round(Number(item.unit_price) * 100),
      ])
      .sort(),
  );
}
export async function recoverCheckout(orderId: string) {
  const cfg = config();
  const db = backend();
  const [{ data: c }, { data: o }, { data: items }] = await Promise.all([
    db
      .from("mp_checkouts")
      .select("claim_id,collector_id,live_mode,preference_id,expires_at")
      .eq("order_id", orderId)
      .single(),
    db
      .from("orders")
      .select("status,amount_cents,service_id")
      .eq("id", orderId)
      .single(),
    db.rpc("mp_checkout_items", { p_order: orderId }),
  ]);
  if (
    !Array.isArray(items) ||
    !items.length ||
    !c ||
    !o ||
    o.status !== "pending" ||
    !(Date.parse(c.expires_at) > Date.now()) ||
    c.preference_id ||
    c.collector_id !== cfg.collector ||
    c.live_mode !== cfg.live
  )
    throw new Error("Checkout não recuperável.");
  const search = await mp(
    `/checkout/preferences/search?external_reference=${encodeURIComponent(orderId)}`,
  );
  if (
    !Array.isArray(search.elements) ||
    search.elements.length !== 1 ||
    search.total !== 1 ||
    typeof search.elements[0].id !== "string"
  )
    throw new Error(
      "Confira as preferências no Mercado Pago; não há uma correspondência única.",
    );
  const pref = await mp(
    `/checkout/preferences/${encodeURIComponent(search.elements[0].id)}`,
  );
  if (
    String(pref.collector_id) !== cfg.collector ||
    pref.external_reference !== orderId ||
    pref.metadata?.tarotify_order_id !== orderId ||
    !Array.isArray(pref.items) ||
    itemSignature(pref.items) !== itemSignature(items) ||
    !(Date.parse(pref.expiration_date_to) > Date.now())
  )
    throw new Error("Preferência incompatível ou expirada.");
  const url = checkoutUrl(
    cfg.live ? pref.init_point : pref.sandbox_init_point,
    cfg.live,
  );
  if (new URL(url).searchParams.get("pref_id") !== pref.id)
    throw new Error("Preferência inválida.");
  const { error } = await db.rpc("save_mp_checkout", {
    p_order: orderId,
    p_claim: c.claim_id,
    p_preference: pref.id,
    p_url: url,
  });
  if (error) throw new Error("Não foi possível recuperar o checkout.");
}
