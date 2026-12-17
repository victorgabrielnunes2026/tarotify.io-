import assert from "node:assert/strict";
// Local adapter for the three named RPCs used by the production checkout.
export async function localRpc(req, backend, env) {
  const u = new URL(req.url);
  assert.equal(u.origin, env.NEXT_PUBLIC_SUPABASE_URL);
  const calls = {
    claim_mp_checkout: [
      "p_order",
      "p_customer",
      "p_claim",
      "p_collector",
      "p_live",
    ],
    save_mp_checkout: ["p_order", "p_claim", "p_preference", "p_url"],
    apply_mp_finance: [
      "p_approved",
      "p_method",
      "p_fees",
      "p_order",
      "p_payment",
      "p_collector",
      "p_live",
      "p_amount",
      "p_refunded",
      "p_status",
      "p_updated",
    ],
  };
  const name = u.pathname.split("/").pop();
  assert.equal(req.method, "POST");
  assert(Object.hasOwn(calls, name));
  assert.equal(u.pathname, "/rest/v1/rpc/" + name);
  assert.equal(req.headers.get("apikey"), env.SUPABASE_SECRET_KEY);
  const body = await req.json(),
    keys = calls[name];
  assert.deepEqual(Object.keys(body).sort(), [...keys].sort());
  const variables = keys.map((k, i) => k + " => $" + (i + 1)).join(",");
  const r = await backend(
    "select " + name + "(" + variables + ") as result",
    keys.map((k) => body[k]),
  );
  return Response.json(r.rows[0].result ?? null);
}
