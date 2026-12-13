import { describe, it, expect } from "vitest";
import { createHmac } from "node:crypto";
import {
  verifySignature,
  checkoutUrl,
  validatePayment,
} from "../../src/lib/mercadopago-validation";
const secret = "synthetic-test-secret";
const now = 1_800_000_000_000;
function request({
  id = "123",
  signedId = "123",
  stamp = String(now / 1000),
  signature = "",
  extra = "",
} = {}) {
  const v1 =
    signature ||
    createHmac("sha256", secret)
      .update(`id:${signedId};request-id:req-123;ts:${stamp};`)
      .digest("hex");
  return new Request(`https://example.invalid/webhook?data.id=${id}${extra}`, {
    method: "POST",
    headers: {
      "x-signature": `ts=${stamp},v1=${v1}`,
      "x-request-id": "req-123",
    },
    body: JSON.stringify({ status: "approved", transaction_amount: 1 }),
  });
}
describe("Mercado Pago authentication", () => {
  it("accepts valid second and millisecond timestamps", () => {
    expect(verifySignature(request(), secret, now)).toBe("123");
    expect(verifySignature(request({ stamp: String(now) }), secret, now)).toBe(
      "123",
    );
  });
  it("rejects forged signatures, substituted IDs and duplicate parameters", () => {
    expect(
      verifySignature(request({ signature: "0".repeat(64) }), secret, now),
    ).toBeNull();
    expect(verifySignature(request({ id: "124" }), secret, now)).toBeNull();
    expect(
      verifySignature(request({ extra: "&data.id=456" }), secret, now),
    ).toBeNull();
    expect(verifySignature(request(), "", now)).toBeNull();
  });
  it("rejects stale replay and unsigned successful checkout returns", () => {
    expect(verifySignature(request(), secret, now + 16 * 60_000)).toBeNull();
    expect(
      verifySignature(
        new Request("https://example.invalid?status=approved&payment_id=123"),
        secret,
        now,
      ),
    ).toBeNull();
  });
  it("rejects untrusted redirect origins and test URL in production", () => {
    expect(
      checkoutUrl(
        "https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=abc",
        true,
      ),
    ).toContain("mercadopago.com.br");
    for (const url of [
      "https://evil.invalid/?pref_id=abc",
      "https://www.mercadopago.com.br.evil.invalid/?pref_id=abc",
      "https://user@www.mercadopago.com.br/?pref_id=abc",
      "https://sandbox.mercadopago.com.br/?pref_id=abc",
    ])
      expect(() => checkoutUrl(url, true)).toThrow();
  });
});
const order = "11111111-1111-4111-8111-111111111111";
const payment = {
  id: 123,
  collector_id: 456,
  external_reference: order,
  currency_id: "BRL",
  transaction_amount: 7,
  live_mode: true,
  status: "approved",
  date_last_updated: "2026-12-13T12:00:00.000-03:00",
  metadata: { tarotify_order_id: order },
};
describe("Authoritative payment response", () => {
  it("validates order identity, seller, currency and environment", () => {
    expect(
      validatePayment(payment, "123", "456", true).transaction_amount,
    ).toBe(7);
    for (const change of [
      { collector_id: 999 },
      { currency_id: "USD" },
      { live_mode: false },
      { id: 999 },
      {
        metadata: { tarotify_order_id: "22222222-2222-4222-8222-222222222222" },
      },
      { transaction_amount: 7.001 },
      { transaction_amount_refunded: 8 },
    ])
      expect(() =>
        validatePayment({ ...payment, ...change }, "123", "456", true),
      ).toThrow();
  });
});
