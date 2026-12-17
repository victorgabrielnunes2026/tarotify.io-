import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// Pure helpers are tested without network, credentials, cookies or production data.
export function verifySignature(
  request: Request,
  secret: string,
  now = Date.now(),
) {
  const url = new URL(request.url);
  const id = url.searchParams.get("data.id");
  const requestId = request.headers.get("x-request-id");
  const signature = request.headers.get("x-signature") || "";
  const parts = signature.split(",").map((p) => p.trim().split("="));
  const ts = parts.filter((p) => p[0] === "ts");
  const v1 = parts.filter((p) => p[0] === "v1");
  if (
    !secret ||
    !id ||
    !/^\d{1,30}$/.test(id) ||
    url.searchParams.getAll("data.id").length !== 1 ||
    !requestId ||
    !/^[a-zA-Z0-9-]{1,100}$/.test(requestId) ||
    ts.length !== 1 ||
    v1.length !== 1 ||
    !/^\d{10,13}$/.test(ts[0][1] || "") ||
    !/^[a-f0-9]{64}$/i.test(v1[0][1] || "")
  )
    return null;
  const stamp = Number(ts[0][1]) * (ts[0][1].length === 10 ? 1000 : 1);
  if (Math.abs(now - stamp) > 15 * 60_000) return null;
  const expected = createHmac("sha256", secret)
    .update(`id:${id};request-id:${requestId};ts:${ts[0][1]};`)
    .digest();
  return timingSafeEqual(expected, Buffer.from(v1[0][1], "hex")) ? id : null;
}

export function checkoutUrl(value: unknown, live: boolean) {
  if (typeof value !== "string")
    throw new Error("Resposta inválida do checkout.");
  const url = new URL(value);
  const hosts = live
    ? ["www.mercadopago.com.br", "www.mercadopago.com"]
    : ["sandbox.mercadopago.com.br", "sandbox.mercadopago.com"];
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !hosts.includes(url.hostname) ||
    !url.searchParams.get("pref_id")
  )
    throw new Error("Destino de pagamento inválido.");
  return url.toString();
}

const identifier = z
  .union([
    z.string().regex(/^\d{1,30}$/),
    z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  ])
  .transform(String);
export const verifiedPaymentSchema = z.object({
  id: identifier,
  collector_id: identifier,
  external_reference: z.string().uuid(),
  currency_id: z.literal("BRL"),
  transaction_amount: z.number().positive().max(15000),
  transaction_amount_refunded: z.number().nonnegative().default(0),
  live_mode: z.boolean(),
  status: z.enum([
    "pending",
    "in_process",
    "authorized",
    "approved",
    "rejected",
    "cancelled",
    "refunded",
    "charged_back",
    "in_mediation",
  ]),
  date_last_updated: z.string().datetime({ offset: true }),
  metadata: z.object({ tarotify_order_id: z.string().uuid() }),
});
export function validatePayment(
  raw: unknown,
  id: string,
  collector: string,
  live: boolean,
) {
  const p = verifiedPaymentSchema.parse(raw);
  if (
    p.id !== id ||
    p.collector_id !== collector ||
    p.live_mode !== live ||
    p.metadata.tarotify_order_id !== p.external_reference ||
    Math.abs(
      p.transaction_amount * 100 - Math.round(p.transaction_amount * 100),
    ) > 0.00001 ||
    p.transaction_amount_refunded > p.transaction_amount
  )
    throw new Error("Pagamento incompatível com o pedido.");
  return p;
}

// Somente campos da resposta autenticada GET /v1/payments/{id}.
export function financialDetails(value: unknown) {
  const raw = z
    .object({
      payment_type_id: z.string().nullish(),
      payment_method_id: z.string().nullish(),
      date_approved: z.iso.datetime({ offset: true }).nullish(),
    })
    .safeParse(value);
  const data = raw.success ? raw.data : {};
  const method =
    data.payment_method_id === "pix"
      ? "pix"
      : data.payment_type_id === "credit_card"
        ? "credit"
        : data.payment_type_id === "debit_card"
          ? "debit"
          : data.payment_type_id === "ticket"
            ? "boleto"
            : data.payment_type_id
              ? "other"
              : "unknown";
  const approved = data.date_approved ?? null;
  const money = z
    .number()
    .min(0)
    .max(15000)
    .refine((x) => Math.abs(x * 100 - Math.round(x * 100)) < 0.00001)
    .transform((x) => Math.round(x * 100));
  const charges = z
    .object({
      charges_details: z.array(
        z.object({
          type: z.string(),
          accounts: z.object({ from: z.string() }),
          amounts: z.object({ original: money, refunded: money.default(0) }),
        }),
      ),
    })
    .safeParse(value);
  if (charges.success && charges.data.charges_details.length) {
    let fee = 0;
    for (const c of charges.data.charges_details) {
      if (c.type !== "fee" || c.accounts.from !== "collector") continue;
      if (c.amounts.refunded > c.amounts.original)
        return { method, approved, fee: null };
      fee += c.amounts.original - c.amounts.refunded;
    }
    if (charges.data.charges_details.some((c) => c.type === "fee"))
      return { method, approved, fee };
  }
  const details = z
    .object({
      fee_details: z.array(
        z.object({ fee_payer: z.enum(["collector", "payer"]), amount: money }),
      ),
    })
    .safeParse(value);
  return {
    method,
    approved,
    fee: details.success
      ? details.data.fee_details.reduce(
          (sum, f) => sum + (f.fee_payer === "collector" ? f.amount : 0),
          0,
        )
      : null,
  };
}
