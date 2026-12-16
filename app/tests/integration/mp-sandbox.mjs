// Explicit opt-in only. No production database, card data or bank transaction.
import { randomUUID, randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { setTimeout as wait } from "node:timers/promises";
import { createServer } from "vite";
import { localRpc } from "./mp-local-rpc.mjs";

export async function runSandbox({ owner, user, backend, alice, token }) {
  if (!token) throw new Error("Sem credencial de teste.");
  const api = "https://api.mercadopago.com";
  const send = globalThis.fetch;
  async function get(path) {
    const response = await send(api + path, {
      headers: { Authorization: "Bearer " + token },
      redirect: "error",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok)
      throw new Error(
        "Mercado Pago recusou a consulta. HTTP " + response.status,
      );
    return response.json();
  }
  const seller = await get("/users/me");
  if (
    !seller.tags?.includes("test_user") ||
    seller.site_id !== "MLB" ||
    !Number.isSafeInteger(seller.id)
  )
    throw new Error(
      "A conta não foi identificada como vendedor de teste do Brasil. Nenhuma preferência emitida.",
    );
  const env = {
    NEXT_PUBLIC_APP_URL: "https://tarotify.invalid",
    NEXT_PUBLIC_SUPABASE_URL: "https://database.invalid",
    SUPABASE_SECRET_KEY: randomUUID(),
    MERCADOPAGO_ACCESS_TOKEN: token,
    MERCADOPAGO_MODE: "test",
    MERCADOPAGO_ENABLED: "true",
    MERCADOPAGO_WEBHOOK_SECRET: randomUUID(),
    MERCADOPAGO_COLLECTOR_ID: String(seller.id),
  };
  const previous = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  const server = await createServer({
    configFile: false,
    envDir: false,
    appType: "custom",
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
    resolve: {
      alias: {
        "@": resolve("src"),
        "server-only": resolve("node_modules/server-only/empty.js"),
      },
    },
  });
  try {
    Object.assign(process.env, env);
    await owner.query("delete from rate_limits");
    const service = (
      await owner.query(
        "select id from services where active and slug='uma-pergunta' and price_cents=700 and question_limit=1",
      )
    ).rows[0]?.id;
    assert(service);
    const id = (
      await user(
        alice,
        "select place_order_checkout($1,'Cliente de teste','teste@example.invalid',$2,'',$3,true,false) as id",
        [service, JSON.stringify(["Teste isolado"]), randomUUID()],
      )
    ).rows[0].id;
    const link = () =>
      user(alice, "select customer_booking_link($1,$2)", [id, hash]);
    const hash = randomBytes(32).toString("hex");
    await assert.rejects(link);
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init),
        url = new URL(req.url);
      if (url.origin === env.NEXT_PUBLIC_SUPABASE_URL)
        return localRpc(req, backend, env);
      if (
        url.origin !== api ||
        req.headers.get("authorization") !== "Bearer " + token
      )
        throw new Error("Destino inválido");
      if (req.method === "GET" && /^\/v1\/payments\/\d+$/.test(url.pathname))
        return send(req, { redirect: "error" });
      if (req.method !== "POST" || url.pathname !== "/checkout/preferences")
        throw new Error("Operação fora do teste");
      const body = await req.json();
      assert.equal(body.external_reference, id);
      assert.equal(body.items.length, 1);
      assert.equal(body.items[0].unit_price, 7);
      assert.equal(body.items[0].quantity, 1);
      // This local process cannot receive webhooks. Reconcile via server-to-server GET.
      delete body.notification_url;
      delete body.auto_return;
      delete body.back_urls;
      return send(url, {
        method: "POST",
        headers: req.headers,
        body: JSON.stringify(body),
        redirect: "error",
        signal: AbortSignal.timeout(12000),
      });
    };
    const { createCheckout, reconcilePayment } = await server.ssrLoadModule(
      "/src/lib/mercadopago.ts",
    );
    const url = await createCheckout(id, alice);
    assert.equal(new URL(url).hostname, "sandbox.mercadopago.com.br");
    console.log(
      "Teste de R$ 7,00. Use somente comprador e cartão de teste em janela anônima.\n" +
        url,
    );
    for (let i = 0; i < 60; i++) {
      await wait(10000);
      const matches = await get("/v1/payments/search?external_reference=" + id);
      const payment = matches.results?.find(
        (p) =>
          p.external_reference === id &&
          p.live_mode === false &&
          p.status === "approved",
      );
      if (!payment) continue;
      await reconcilePayment(String(payment.id));
      await reconcilePayment(String(payment.id));
      const result = await owner.query(
        "select o.status from orders o join payments p on p.order_id=o.id where o.id=$1 and p.status='approved' and o.amount_cents=700",
        [id],
      );
      assert.equal(result.rows[0]?.status, "paid");
      await link();
      const slot = (
        await user(
          alice,
          "select starts_at from available_slots($1,$2,current_date+14) limit 1",
          [id, hash],
        )
      ).rows[0];
      assert(slot);
      await user(alice, "select book_appointment($1,$2,$3)", [
        id,
        hash,
        slot.starts_at,
      ]);
      assert.equal(
        (await owner.query("select status from orders where id=$1", [id]))
          .rows[0].status,
        "scheduled",
      );
      console.log(
        "SANDBOX OK. Pagamento de teste consultado no Mercado Pago, confirmado e agendado no PostgreSQL isolado. Webhook externo não avaliado.",
      );
      return;
    }
    throw new Error(
      "Não houve aprovação de teste verificável durante os dez minutos.",
    );
  } finally {
    globalThis.fetch = send;
    for (const [k, v] of Object.entries(previous)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await server.close();
  }
}
