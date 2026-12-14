import { createHmac, randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { resolve } from "node:path";
import { createServer } from "vite";

// Only the isolated PostgreSQL harness calls this. The application code is loaded
// unchanged. No request can fall through to an external service.
export async function exerciseCheckout({
  owner,
  user,
  backend,
  pass,
  reject,
  alice,
  service,
  sql,
  type,
  method,
  paymentId,
}) {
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
  const env = {
    NEXT_PUBLIC_APP_URL: "https://stage.invalid",
    NEXT_PUBLIC_SUPABASE_URL: "https://database.invalid",
    SUPABASE_SECRET_KEY: randomUUID(),
    MERCADOPAGO_ENABLED: "true",
    MERCADOPAGO_MODE: "test",
    MERCADOPAGO_COLLECTOR_ID: "456",
    MERCADOPAGO_ACCESS_TOKEN: randomUUID(),
    MERCADOPAGO_WEBHOOK_SECRET: randomUUID(),
  };
  const oldEnv = Object.fromEntries(
    Object.keys(env).map((k) => [k, process.env[k]]),
  );
  const originalFetch = globalThis.fetch;
  try {
    Object.assign(process.env, env);
    await owner.query("delete from rate_limits");
    const qty = type === "debit_card" ? 2 : 1;
    const id =
      qty === 1
        ? (await user(alice, sql, [service, randomUUID()])).rows[0].id
        : (
            await user(
              alice,
              "select place_cart_checkout($1,'Cliente teste','test@example.invalid',$2,true) as id",
              [
                JSON.stringify(
                  Array.from({ length: qty }, () => ({
                    service,
                    questions: [],
                    context: "",
                  })),
                ),
                randomUUID(),
              ],
            )
          ).rows[0].id;
    const order = (
      await owner.query(
        "select amount_cents, duration_minutes from orders where id=$1",
        [id],
      )
    ).rows[0];
    const amount = (qty * order.amount_cents) / 100;
    const preferenceId = "local-test-" + id;
    const sandbox =
      "https://sandbox.mercadopago.com.br/checkout/v1/redirect?pref_id=" +
      preferenceId;
    let preference,
      created = 0,
      lookups = 0,
      offline = false;
    const payment = {
      id: paymentId,
      payment_method_id: method,
      payment_type_id: type,
      installments: 1,
      collector_id: 456,
      external_reference: id,
      metadata: { tarotify_order_id: id },
      currency_id: "BRL",
      transaction_amount: amount,
      live_mode: false,
      status: "pending",
      date_last_updated: "2026-12-13T12:00:00Z",
    };
    const calls = {
      claim_mp_checkout: [
        "p_order",
        "p_customer",
        "p_claim",
        "p_collector",
        "p_live",
      ],
      save_mp_checkout: ["p_order", "p_claim", "p_preference", "p_url"],
      apply_mp_payment: [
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
    globalThis.fetch = async (input, init) => {
      const req = new Request(input, init);
      const u = new URL(req.url);
      if (u.origin === env.NEXT_PUBLIC_SUPABASE_URL) {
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
      assert.equal(u.origin, "https://api.mercadopago.com");
      assert.equal(
        req.headers.get("authorization"),
        "Bearer " + env.MERCADOPAGO_ACCESS_TOKEN,
      );
      if (u.pathname === "/checkout/preferences" && req.method === "POST") {
        created++;
        assert.equal(req.headers.get("x-idempotency-key"), id);
        preference = await req.json();
        return Response.json({
          id: preferenceId,
          collector_id: 456,
          external_reference: id,
          sandbox_init_point: sandbox,
        });
      }
      assert.equal(u.pathname, "/v1/payments/" + paymentId);
      assert.equal(req.method, "GET");
      lookups++;
      return offline
        ? new Response(null, { status: 503 })
        : Response.json(payment);
    };
    const { createCheckout } = await server.ssrLoadModule(
      "/src/lib/mercadopago.ts",
    );
    const { POST } = await server.ssrLoadModule(
      "/src/app/api/payments/mercadopago/webhook/route.ts",
    );
    function notify(signed = true) {
      const ts = String(Math.floor(Date.now() / 1000)),
        requestId = "checkout-13";
      const mac = createHmac("sha256", env.MERCADOPAGO_WEBHOOK_SECRET)
        .update(
          "id:" + paymentId + ";request-id:" + requestId + ";ts:" + ts + ";",
        )
        .digest("hex");
      const u = new URL(preference.notification_url);
      u.searchParams.set("data.id", String(paymentId));
      u.searchParams.set("type", "payment");
      return POST(
        new Request(u, {
          method: "POST",
          headers: {
            "x-request-id": requestId,
            "x-signature":
              "ts=" + ts + ",v1=" + (signed ? mac : "0".repeat(64)),
          },
          body: JSON.stringify({
            status: "approved",
            transaction_amount: amount,
          }),
        }),
      );
    }
    const orderState = async () =>
      (await owner.query("select status from orders where id=$1", [id])).rows[0]
        .status;
    const token = String(paymentId).padStart(64, "8");
    const getLink = () =>
      user(alice, "select customer_booking_link($1,$2)", [id, token]);
    assert.equal(await createCheckout(id, alice), sandbox);
    assert.equal(await createCheckout(id, alice), sandbox);
    assert.equal(created, 1);
    assert.equal(preference.items[0].quantity, qty);
    assert.equal(preference.items[0].unit_price, amount / qty);
    assert.equal(preference.items[0].currency_id, "BRL");
    assert.deepEqual(preference.payment_methods, { installments: 1 });
    assert.equal(preference.items.length, 1);
    assert.equal(preference.external_reference, id);
    assert.equal(
      preference.notification_url,
      env.NEXT_PUBLIC_APP_URL +
        "/api/payments/mercadopago/webhook?source_news=webhooks",
    );
    assert.equal(
      preference.back_urls.success,
      env.NEXT_PUBLIC_APP_URL + "/conta/pedidos/" + id,
    );
    assert.doesNotMatch(
      JSON.stringify(preference),
      /test@example.invalid|Cliente teste|questions|context/,
    );
    pass(
      "checkout usa preço do banco, reaproveita a preferência e não envia dados da consulta",
    );
    process.env.MERCADOPAGO_ENABLED = "false";
    assert.equal((await notify()).status, 503);
    assert.equal(lookups, 0);
    process.env.MERCADOPAGO_ENABLED = "true";
    assert.equal((await notify(false)).status, 401);
    assert.equal(lookups, 0);
    pass(
      "webhook desligado ou com assinatura inválida não faz consultas externas",
    );
    offline = true;
    assert.equal((await notify()).status, 503);
    offline = false;
    assert.equal((await notify()).status, 200);
    assert.equal(await orderState(), "pending");
    await reject(
      "status aprovado no corpo não libera a agenda enquanto API informa pendente",
      getLink,
    );
    if (type !== "bank_transfer") {
      payment.status = type === "credit_card" ? "authorized" : "in_process";
      payment.date_last_updated = "2026-12-13T12:00:30Z";
      assert.equal((await notify()).status, 200);
      assert.equal(await orderState(), "pending");
      await reject(
        "cartão sem aprovação final não libera agendamento",
        getLink,
      );
    }
    payment.status = "approved";
    payment.date_last_updated = "2026-12-13T12:01:00Z";
    payment.transaction_amount = amount + 1;
    assert.equal((await notify()).status, 503);
    assert.equal(await orderState(), "pending");
    pass("valor divergente no webhook mantém o pedido pendente");
    payment.transaction_amount = amount;
    assert.equal((await notify()).status, 200);
    assert.equal((await notify()).status, 200);
    assert.equal(await orderState(), "paid");
    assert.equal(
      (
        await owner.query(
          "select count(*)::int as n from mp_payment_events where order_id=$1 and status='approved'",
          [id],
        )
      ).rows[0].n,
      1,
    );
    pass(
      "webhook assinado e consulta de pagamento simulada aprovam uma única vez no PostgreSQL",
    );
    await getLink();
    // Reproduce the real weekly schedule only in the isolated test database.
    await owner.query("update availability set active=false");
    await owner.query("update availability_exceptions set active=false");
    await owner.query(
      "insert into availability(weekday,starts_at,ends_at,active) select d,s,e,true from generate_series(1,5) as days(d) cross join (values(time '08:00',time '12:00'),(time '13:00',time '20:00')) as blocks(s,e) on conflict (weekday,starts_at,ends_at) do update set active=true",
    );
    const slots = await user(
      alice,
      "select starts_at, extract(dow from starts_at at time zone 'America/Sao_Paulo')::int as dow, (extract(epoch from (starts_at at time zone 'America/Sao_Paulo')::time)/60)::int as minutes from available_slots($1,$2,current_date+14)",
      [id, token],
    );
    assert(slots.rows.length > 0);
    const buffer = (
      await owner.query(
        "select buffer_minutes from scheduling_settings where id",
      )
    ).rows[0].buffer_minutes;
    for (const { dow, minutes } of slots.rows) {
      const end = minutes + order.duration_minutes + buffer;
      assert(dow >= 1 && dow <= 5);
      assert((minutes >= 480 && end <= 720) || (minutes >= 780 && end <= 1200));
    }
    assert(
      slots.rows.some((s) => s.minutes === 480) &&
        slots.rows.some((s) => s.minutes === 780),
    );
    pass(
      "horários reais em São Paulo respeitam almoço, dias úteis, duração e intervalo",
    );
    const invalid = (
      await owner.query(
        "select (d::date + t) at time zone 'America/Sao_Paulo' as at_utc from (select ($1::timestamptz at time zone 'America/Sao_Paulo')::date as d) days cross join (values (time '11:45'),(time '12:00'),(time '12:45'),(time '19:45'),(time '20:00')) times(t)",
        [slots.rows[0].starts_at],
      )
    ).rows;
    for (const { at_utc } of invalid) {
      await assert.rejects(
        user(alice, "select book_appointment($1,$2,$3)", [id, token, at_utc]),
      );
    }
    assert.equal(await orderState(), "paid");
    pass(
      "reserva direta durante ou atravessando almoço e fechamento é recusada sem consumir o link",
    );
    const reserve = () =>
      user(alice, "select book_appointment($1,$2,$3)", [
        id,
        token,
        slots.rows[0].starts_at,
      ]);
    await reserve();
    assert.equal(await orderState(), "scheduled");
    await reject(
      "após a reserva, o mesmo link não permite agendar novamente",
      reserve,
    );
    payment.date_last_updated = "2026-12-13T12:02:00Z";
    const chargeback = type === "credit_card";
    payment.status = chargeback ? "charged_back" : "refunded";
    payment.transaction_amount_refunded = chargeback ? 0 : amount;
    assert.equal((await notify()).status, 200);
    assert.equal(await orderState(), "cancelled");
    assert.equal(
      (
        await owner.query("select status from appointments where order_id=$1", [
          id,
        ])
      ).rows[0].status,
      "cancelled",
    );
    pass(
      (chargeback ? "chargeback" : "devolução") +
        " com confirmação do provedor cancela a reserva ativa",
    );
  } finally {
    globalThis.fetch = originalFetch;
    for (const [k, v] of Object.entries(oldEnv)) {
      if (v === undefined) delete process.env[k];
      else process.env[k] = v;
    }
    await server.close();
  }
}
