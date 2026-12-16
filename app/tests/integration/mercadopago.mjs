import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { exerciseCheckout } from "./checkout-webhook.mjs";
export async function testMercadoPago({
  owner,
  user,
  reject,
  pass,
  alice,
  bob,
  admin,
  service,
  testToken,
}) {
  await owner.query(
    "create role service_role bypassrls;create function auth.role() returns text language sql stable as $$ select nullif(current_setting('request.jwt.claim.role',true),'') $$;grant usage on schema public,auth to service_role;",
  );
  await owner.query(
    await readFile(
      "supabase/migrations/202612130008_mercadopago_checkout.sql",
      "utf8",
    ),
  );
  await owner.query(
    await readFile("supabase/migrations/202612140009_cart.sql", "utf8"),
  );
  await owner.query(
    await readFile(
      "supabase/migrations/202612140010_availability_preview.sql",
      "utf8",
    ),
  );
  const key = randomUUID();
  const sql =
    "select place_order_checkout($1,'Cliente teste','test@example.invalid','[]','',$2,true,false) as id";
  await owner.query("delete from rate_limits");
  await reject("banco impede pedidos com checkout fechado", () =>
    user(alice, sql, [service, key]),
  );
  await reject("cliente não ativa vendas", () =>
    user(alice, "select configure_checkout(true)"),
  );
  await user(admin, "select configure_checkout(true)");
  await reject("cliente não habilita emergência", () =>
    user(alice, "select set_checkout_emergency($1,true)", [service]),
  );
  await user(admin, "select set_checkout_emergency($1,true)", [service]);
  await user(admin, "select authorize_emergency($1,$2)", [alice, service]);
  const urgent = sql.replace("true,false", "true,true");
  const urgentId = (await user(alice, urgent, [service, randomUUID()])).rows[0]
    .id;
  const emergencyOrder = (
    await owner.query(
      "select amount_cents,base_amount_cents from orders where id=$1",
      [urgentId],
    )
  ).rows[0];
  assert.equal(
    emergencyOrder.amount_cents,
    Math.round(emergencyOrder.base_amount_cents * 1.5),
  );
  pass("emergência por Checkout Pro sem QR manual calcula adicional de 50%");
  await reject("autorização de emergência do checkout só vale uma vez", () =>
    user(alice, urgent, [service, randomUUID()]),
  );
  const id = (await user(alice, sql, [service, key])).rows[0].id;
  assert.equal((await user(alice, sql, [service, key])).rows[0].id, id);
  pass("Checkout Pro mantém idempotência e calcula o preço no banco");
  const peek = "select preview_slots($1,$2,$3,$4) as result";
  await reject("prévia de pedido alheio bloqueada", () =>
    user(bob, peek, [null, id, 0, false]),
  );
  await reject("prévia sem escopo recusada", () =>
    user(alice, peek, [service, id, 0, false]),
  );
  await reject("prévia com semana excessiva recusada", () =>
    user(alice, peek, [service, null, 26, false]),
  );
  await reject("consulta interna de horários continua privada", () =>
    user(alice, "select reading_fits(1,false,now(),null)"),
  );
  await owner.query("begin");
  try {
    await owner.query("set local role anon");
    const preview = (await owner.query(peek, [service, null, 0, false])).rows[0]
      .result;
    assert.deepEqual(Object.keys(preview).sort(), [
      "duration",
      "emergency",
      "first",
      "last",
      "more",
      "slots",
    ]);
    assert(preview.slots.every((t) => /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(t)));
    pass("visitante vê só horários e dados públicos da prévia");
  } finally {
    await owner.query("rollback");
  }
  const urgentPreview = (await user(alice, peek, [null, urgentId, 0, false]))
    .rows[0].result;
  assert.equal(urgentPreview.emergency, true);
  pass("prévia de pedido respeita modalidade de emergência registrada");
  const amount = (
    await owner.query("select amount_cents from orders where id=$1", [id])
  ).rows[0].amount_cents;
  await reject("cliente não aprova nem chama conciliação privilegiada", () =>
    user(
      alice,
      "select apply_mp_payment($1,'123','456',true,$2,0,'approved',now())",
      [id, amount],
    ),
  );
  await reject("administrador não aprova manualmente Mercado Pago", () =>
    user(admin, "select review_payment($1,true,'reference-test','Teste')", [
      id,
    ]),
  );
  await reject("cliente não agenda antes da confirmação", () =>
    user(alice, "select customer_booking_link($1,repeat('a',64))", [id]),
  );
  assert.equal(
    (await user(bob, "select * from orders where id=$1", [id])).rows.length,
    0,
  );
  pass("pedido de outro cliente não vaza");
  async function backend(query, args = []) {
    await owner.query("begin");
    try {
      await owner.query("set local role service_role");
      await owner.query(
        "select set_config('request.jwt.claim.role','service_role',true)",
      );
      const r = await owner.query(query, args);
      await owner.query("commit");
      return r;
    } catch (e) {
      await owner.query("rollback");
      throw e;
    }
  }
  if (process.argv.includes("--mp-sandbox")) {
    const { runSandbox } = await import("./mp-sandbox.mjs");
    return runSandbox({ owner, user, backend, alice, token: testToken });
  }
  const claim = randomUUID();
  await reject("checkout de terceiro recusado no backend", () =>
    backend("select claim_mp_checkout($1,$2,$3,'456',true)", [id, bob, claim]),
  );
  await backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
    id,
    alice,
    claim,
  ]);
  const recovery = await backend(
    "select c.claim_id,c.collector_id,c.live_mode,c.preference_id,c.expires_at,o.status,o.amount_cents,o.service_id from mp_checkouts c join orders o on o.id=c.order_id where c.order_id=$1",
    [id],
  );
  assert.equal(recovery.rows[0].claim_id, claim);
  assert.equal(recovery.rows[0].amount_cents, amount);
  pass("recuperação lê os campos necessários sem permissões implícitas");
  assert.equal(
    (await user(alice, "select * from mp_checkouts where order_id=$1", [id]))
      .rows.length,
    0,
  );
  pass("cliente não lê a referência interna de recuperação");
  await reject("segunda preferência bloqueada enquanto criação é incerta", () =>
    backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
      id,
      alice,
      randomUUID(),
    ]),
  );
  await backend(
    "select save_mp_checkout($1,$2,'pref-test','https://www.mercadopago.com.br/checkout?pref_id=pref-test')",
    [id, claim],
  );
  const resumed = (
    await backend("select claim_mp_checkout($1,$2,$3,'456',true) as v", [
      id,
      alice,
      randomUUID(),
    ])
  ).rows[0].v;
  assert.match(resumed.checkout_url, /pref-test/);
  pass("retentativa reutiliza o mesmo checkout");
  const apply = "select apply_mp_payment($1,$2,$3,$4,$5,$6,$7,$8)";
  const values = [
    id,
    "123",
    "456",
    true,
    amount,
    0,
    "approved",
    "2026-12-13T12:00:00Z",
  ];
  for (const [index, value] of [
    [2, "999"],
    [3, false],
    [4, amount - 1],
  ]) {
    const wrong = [...values];
    wrong[index] = value;
    await reject(
      "pagamento com valor, recebedor ou ambiente divergente recusado",
      () => backend(apply, wrong),
    );
  }
  await backend(apply, values);
  await backend(apply, values);
  assert.equal(
    (await owner.query("select status from orders where id=$1", [id])).rows[0]
      .status,
    "paid",
  );
  assert.equal(
    (
      await owner.query(
        "select count(*)::int as n from mp_payment_events where order_id=$1",
        [id],
      )
    ).rows[0].n,
    1,
  );
  pass("aprovação verificada libera agenda uma única vez");
  await user(alice, "select customer_booking_link($1,repeat('a',64))", [id]);
  pass("cliente pago recebe link seguro para agendar");
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    0,
    "pending",
    "2026-12-13T11:00:00Z",
  ]);
  assert.equal(
    (await owner.query("select status from payments where order_id=$1", [id]))
      .rows[0].status,
    "approved",
  );
  pass("notificação antiga não desfaz aprovação");
  await backend(apply, [
    id,
    "124",
    "456",
    true,
    amount,
    0,
    "approved",
    "2026-12-13T12:05:00Z",
  ]);
  assert.equal(
    (
      await owner.query(
        "select outcome from mp_payment_events where payment_id='124'",
      )
    ).rows[0].outcome,
    "additional_payment_requires_review",
  );
  pass("pagamento adicional é sinalizado sem segunda liberação");
  await reject(
    "administrador não registra devolução manual de Mercado Pago",
    () =>
      user(
        admin,
        "select record_refund($1,100,'reference-refund','Teste de devolução')",
        [id],
      ),
  );
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    100,
    "approved",
    "2026-12-13T12:30:00Z",
  ]);
  assert.equal(
    (await owner.query("select status from payments where order_id=$1", [id]))
      .rows[0].status,
    "refunded",
  );
  assert.equal(
    (
      await owner.query(
        "select sum(amount_cents)::int as n from refunds where order_id=$1",
        [id],
      )
    ).rows[0].n,
    100,
  );
  pass(
    "devolução parcial preserva receita bruta e registra apenas o valor devolvido",
  );
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    0,
    "approved",
    "2026-12-13T12:40:00Z",
  ]);
  assert.equal(
    (await owner.query("select status from payments where order_id=$1", [id]))
      .rows[0].status,
    "refunded",
  );
  pass("resposta sem devolução anterior não libera agenda novamente");
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    amount,
    "refunded",
    "2026-12-13T13:00:00Z",
  ]);
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    amount,
    "refunded",
    "2026-12-13T13:00:00Z",
  ]);
  assert.equal(
    (await owner.query("select status from orders where id=$1", [id])).rows[0]
      .status,
    "cancelled",
  );
  assert.equal(
    (
      await owner.query(
        "select sum(amount_cents)::int as n from refunds where order_id=$1",
        [id],
      )
    ).rows[0].n,
    amount,
  );
  pass("devolução verificada cancela acesso e não duplica registro");
  await reject("link não funciona após reembolso", () =>
    user(alice, "select available_slots($1,repeat('a',64),current_date)", [id]),
  );
  await backend(apply, [
    id,
    "123",
    "456",
    true,
    amount,
    0,
    "approved",
    "2026-12-13T14:00:00Z",
  ]);
  assert.equal(
    (await owner.query("select status from payments where order_id=$1", [id]))
      .rows[0].status,
    "refunded",
  );
  pass("replay posterior não reabre pagamento devolvido");
  await owner.query("delete from rate_limits");
  const cartKey = randomUUID();
  const unit = { service, questions: [], context: "Leitura 1" };
  const cartSql =
    "select place_cart_checkout($1,'Cliente teste','test@example.invalid',$2,true) as id";
  const cart = (items) =>
    user(alice, cartSql, [JSON.stringify(items), cartKey]);
  await reject("carrinho rejeita nove leituras", () =>
    cart(Array(9).fill(unit)),
  );
  await reject("carrinho rejeita preço fornecido pelo cliente", () =>
    cart([unit, { ...unit, price: 1 }]),
  );
  await reject("erro na última leitura desfaz o carrinho", () =>
    cart([unit, { ...unit, service: randomUUID() }]),
  );
  assert.equal(
    (
      await owner.query("select id from orders where idempotency_key=$1", [
        cartKey,
      ])
    ).rowCount,
    0,
  );
  const lines = [unit, { ...unit, context: "Leitura 2" }];
  const root = (await cart(lines)).rows[0].id;
  assert.equal((await cart(lines)).rows[0].id, root);
  const group = async () =>
    (
      await user(
        alice,
        "select id,context,status from orders where cart_id=$1 order by number",
        [root],
      )
    ).rows;
  assert.deepEqual(
    (await group()).map((r) => r.context),
    ["Leitura 1", "Leitura 2"],
  );
  assert.equal(
    (await user(bob, "select id from orders where cart_id=$1", [root]))
      .rowCount,
    0,
  );
  pass("carrinho idempotente e privado preserva contextos individuais");
  const child = (await group())[1].id;
  await reject("leitura do carrinho não permite agendar sem pagamento", () =>
    user(alice, "select customer_booking_link($1,repeat('e',64))", [child]),
  );
  const cartClaim = randomUUID();
  const checkout = (id) =>
    backend("select claim_mp_checkout($1,$2,$3,'456',true) as result", [
      id,
      alice,
      cartClaim,
    ]);
  await reject("pedido secundário não gera outra cobrança", () =>
    checkout(child),
  );
  const items = (await checkout(root)).rows[0].result.items;
  assert.equal(items[0].quantity, 2);
  assert.equal(items[0].unit_price, amount / 100);
  await backend(
    "select save_mp_checkout($1,$2,'pref-cart','https://www.mercadopago.com.br/checkout?pref_id=pref-cart')",
    [root, cartClaim],
  );
  const settle = (total, refund, stamp) =>
    backend(
      "select apply_mp_payment($1,'88001','456',true,$2,$3,'approved',$4)",
      [root, total, refund, stamp],
    );
  await reject("valor de só uma leitura não libera o carrinho", () =>
    settle(amount, 0, "2026-12-14T10:00Z"),
  );
  await settle(2 * amount, 0, "2026-12-14T10:00Z");
  assert.deepEqual(
    (await group()).map((r) => r.status),
    ["paid", "paid"],
  );
  await user(alice, "select customer_booking_link($1,repeat('d',64))", [root]);
  await user(alice, "select customer_booking_link($1,repeat('e',64))", [child]);
  pass("uma aprovação permite dois links de agendamento independentes");
  await settle(2 * amount, amount, "2026-12-14T10:01Z");
  await settle(2 * amount, amount, "2026-12-14T10:02Z");
  assert.deepEqual(
    (await group()).map((r) => r.status),
    ["paid", "cancelled"],
  );
  assert.equal(
    (
      await owner.query(
        "select sum(amount_cents)::int as n from refunds where order_id in ($1,$2)",
        [root, child],
      )
    ).rows[0].n,
    amount,
  );
  pass(
    "estorno parcial repetido não duplica valores nem cancela outra leitura",
  );
  const other = (
    await owner.query(
      "select id,price_cents,question_limit from services where active and id<>$1 limit 1",
      [service],
    )
  ).rows[0];
  const mix = (
    await user(alice, cartSql, [
      JSON.stringify([
        unit,
        {
          service: other.id,
          context: "",
          questions: Array(other.question_limit).fill("Pergunta"),
        },
      ]),
      randomUUID(),
    ])
  ).rows[0].id;
  const mixedItems = (await checkout(mix)).rows[0].result.items;
  assert.equal(mixedItems.length, 2);
  assert.equal(mixedItems[1].unit_price, other.price_cents / 100);
  pass("carrinho com dois serviços envia os valores do catálogo");
  await reject("cliente não consulta itens pela função de conciliação", () =>
    user(bob, "select mp_checkout_items($1)", [mix]),
  );
  for (const [type, method, paymentId] of [
    ["bank_transfer", "pix", 81234],
    ["credit_card", "visa", 81235],
    ["credit_card", "master", 81237],
    ["debit_card", "debvisa", 81236],
  ]) {
    await exerciseCheckout({
      owner,
      user,
      backend,
      alice: paymentId === 81237 ? admin : alice,
      service,
      sql,
      type,
      method,
      paymentId,
      pass: (name) =>
        pass((paymentId === 81237 ? "admin • " : "") + type + " • " + name),
      reject: (name, fn) => reject(type + " • " + name, fn),
    });
  }
}
