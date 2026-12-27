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
  await owner.query(
    await readFile(
      "supabase/migrations/202612170012_financial_export.sql",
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
    await owner.query(
      await readFile(
        "supabase/migrations/202612160011_requested_booking.sql",
        "utf8",
      ),
    );
    return runSandbox({ owner, user, backend, alice, admin, token: testToken });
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
  await owner.query(
    await readFile(
      "supabase/migrations/202612160011_requested_booking.sql",
      "utf8",
    ),
  );
  await owner.query("delete from rate_limits");
  const slots = (await user(alice, peek, [service, null, 2, false])).rows[0]
    .result.slots;
  assert.ok(slots.length > 1);
  const create = (who, starts, k = randomUUID()) =>
    user(
      who,
      "select place_requested_checkout($1,'Teste','teste@example.invalid',$2,true,false) as id",
      [
        JSON.stringify(
          starts.map((start) => ({
            service,
            questions: [],
            context: "",
            start,
          })),
        ),
        k,
      ],
    );
  await reject("sem horário não cria pedido", () => create(alice, [null]));
  await reject("rota anterior bloqueada", () =>
    user(alice, sql, [service, randomUUID()]),
  );
  await reject("horários sobrepostos desfazem carrinho", () =>
    create(alice, [slots[0], slots[0]]),
  );
  const multi = (await create(alice, [slots[0], slots.at(-1)])).rows[0].id;
  assert.equal(
    (
      await owner.query(
        "select count(*)::int n from orders where cart_id=$1 and requested_start is not null",
        [multi],
      )
    ).rows[0].n,
    2,
  );
  pass("carrinho grava um horário por leitura");
  const reqKey = randomUUID();
  const a = (await create(alice, [slots[0]], reqKey)).rows[0].id,
    b = (await create(bob, [slots[0]])).rows[0].id;
  assert.equal((await create(alice, [slots[0]], reqKey)).rows[0].id, a);
  const time = slots[0].replace(" ", "T") + ":00-03:00";
  const confirm = (who, id) =>
    user(who, "select confirm_requested_start($1,$2) as id", [id, time]);
  await reject("admin não confirma antes do pagamento", () =>
    confirm(admin, a),
  );
  await reject("terceiro não altera horário", () =>
    user(bob, "select change_requested_start($1,$2)", [a, slots[1]]),
  );
  for (const [i, order, customer] of [
    [0, a, alice],
    [1, b, bob],
  ]) {
    const claim = randomUUID(),
      pref = "req-" + i;
    await backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
      order,
      customer,
      claim,
    ]);
    await backend("select save_mp_checkout($1,$2,$3,$4)", [
      order,
      claim,
      pref,
      "https://www.mercadopago.com.br/checkout?pref_id=" + pref,
    ]);
    const price = (
      await owner.query("select amount_cents from orders where id=$1", [order])
    ).rows[0].amount_cents;
    await backend(
      "select apply_mp_payment($1,$2,'456',true,$3,0,'approved',now())",
      [order, String(900001 + i), price],
    );
  }
  await reject("cliente não confirma pedido pago", () => confirm(alice, a));
  await user(alice, "select customer_booking_link($1,repeat('f',64))", [a]);
  await reject("link não contorna aprovação inicial", () =>
    user(alice, "select book_appointment($1,repeat('f',64),$2)", [a, time]),
  );
  await user(alice, "select change_requested_start($1,$2)", [a, slots[1]]);
  await reject("admin não confirma seleção desatualizada", () =>
    confirm(admin, a),
  );
  await user(alice, "select change_requested_start($1,$2)", [a, slots[0]]);
  const race = await Promise.allSettled([confirm(admin, a), confirm(admin, b)]);
  const success = race.filter((r) => r.status === "fulfilled");
  if (!success.length) throw race[0].reason;
  assert.equal(success.length, 1);
  pass("duas confirmações simultâneas, só uma vaga");
  const report =
    "select financial_export(current_date-1,current_date+1,$1,$2,$3) as v";
  await reject("usuário comum não acessa o financeiro", () =>
    user(alice, report, [null, null, null]),
  );
  const mclaim = randomUUID();
  await backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
    multi,
    alice,
    mclaim,
  ]);
  await backend(
    "select save_mp_checkout($1,$2,'fee-test','https://www.mercadopago.com.br/checkout?pref_id=fee-test')",
    [multi, mclaim],
  );
  const sum = (
    await owner.query(
      "select sum(amount_cents)::int n from orders where cart_id=$1",
      [multi],
    )
  ).rows[0].n;
  const at = new Date().toISOString();
  const verified =
    "select apply_mp_finance($1,'97777','456',true,$2,0,'approved',$3,$3,'debit',101)";
  await backend(verified, [multi, sum, at]);
  await backend(verified, [multi, sum, at]);
  const exported = (await user(admin, report, [service, "debit", "paid"]))
    .rows[0].v;
  assert.equal(exported.length, 2);
  assert.equal(exported[0].basket, exported[1].basket);
  assert.equal(
    exported.reduce((n, x) => n + x.fee, 0),
    101,
  );
  assert.equal(
    exported.reduce((n, x) => n + x.received, 0),
    sum,
  );
  assert.deepEqual(
    Object.keys(exported[0]).sort(),
    "basket created due fee id method paid received refund service state".split(
      " ",
    ),
  );
  pass("exportação privada rateia taxa e não duplica webhook nem carrinho");
  await backend(
    "select apply_mp_finance($1,'97777','456',true,$2,100,'approved',$3::timestamptz+interval '1 second',$3,'debit',99)",
    [multi, sum, at],
  );
  const partial = (await user(admin, report, [service, "debit", "partial"]))
    .rows[0].v;
  assert.equal(partial.length, 1);
  assert.equal(partial[0].refund, 100);
  pass("estorno parcial e filtros por situação, método e serviço");
  const ap = success[0].value.rows[0].id;
  assert.equal(
    (await user(alice, "select * from agenda_receipts")).rowCount,
    0,
  );
  assert.equal(
    (
      await user(
        admin,
        "select * from agenda_receipts where appointment_id=$1",
        [ap],
      )
    ).rowCount,
    1,
  );
  await reject("cliente não dispara mensagem", () =>
    user(alice, "select mark_agenda_receipt($1,'sending')", [ap]),
  );
  const mark = (state) =>
    user(admin, "select mark_agenda_receipt($1,$2) ok", [ap, state]);
  assert.equal((await mark("sending")).rows[0].ok, true);
  assert.equal((await mark("sending")).rows[0].ok, false);
  assert.equal((await mark("accepted")).rows[0].ok, true);
  assert.equal((await mark("sending")).rows[0].ok, false);
  pass("comprovante privado e proteção contra reenvio");
  await owner.query(
    await readFile(
      "supabase/migrations/202612240013_delivery_checkout.sql",
      "utf8",
    ),
  );
  await owner.query("delete from rate_limits");
  const delivery = (items, key = randomUUID(), urgent = false) =>
    user(
      alice,
      "select place_delivery_checkout($1,'Teste','teste@example.invalid',$2,true,$3) as id",
      [JSON.stringify(items), key, urgent],
    );
  const line = { service, questions: [], context: "" };
  await reject("checkout de horários desativado", () =>
    create(alice, [slots[0]]),
  );
  await reject("nova compra recusa horário", () =>
    delivery([{ ...line, start: slots[0] }]),
  );
  await reject("entrega não aceita preço enviado pelo cliente", () =>
    delivery([{ ...line, price: 0 }]),
  );
  await reject("emergência continua exigindo autorização", () =>
    delivery([line], randomUUID(), true),
  );
  const pair = (await delivery([line, line])).rows[0].id;
  assert.equal(
    (
      await owner.query(
        "select count(*)::int n from orders where cart_id=$1 and requested_start is null",
        [pair],
      )
    ).rows[0].n,
    2,
  );
  pass("carrinho sem horário em todas as leituras");
  const deliveryKey = randomUUID();
  const did = (await delivery([line], deliveryKey)).rows[0].id;
  assert.equal((await delivery([line], deliveryKey)).rows[0].id, did);
  pass("compra individual sem horário e sem duplicar pedido");
  const finish = (who) => user(who, "select complete_order($1)", [did]);
  await reject("não libera entrega antes do pagamento", () => finish(admin));
  const dclaim = randomUUID();
  await backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
    did,
    alice,
    dclaim,
  ]);
  await backend(
    "select save_mp_checkout($1,$2,'d-test','https://www.mercadopago.com.br/checkout?pref_id=d-test')",
    [did, dclaim],
  );
  const dAmount = (
    await owner.query("select amount_cents from orders where id=$1", [did])
  ).rows[0].amount_cents;
  await backend(verified.replace("97777", "98888"), [
    did,
    dAmount,
    new Date().toISOString(),
  ]);
  assert.match(
    (
      await user(
        alice,
        "select message from notifications where order_id=$1 and event='order_paid'",
        [did],
      )
    ).rows[0].message,
    /48 horas/,
  );
  pass("aviso após pagamento confirmado informa 48 horas");
  await reject("entrega não aceita link de agendamento", () =>
    user(alice, "select customer_booking_link($1,repeat('e',64))", [did]),
  );
  await reject("sem foto e áudio a entrega não é liberada", () =>
    finish(admin),
  );
  const addFile = (kind, mime) =>
    user(admin, "select add_consultation_file($1,$2,$3,$3,$4,100)", [
      did,
      did + "/" + kind,
      kind,
      mime,
    ]);
  await addFile("photo", "image/jpeg");
  await reject("apenas foto não libera entrega", () => finish(admin));
  await addFile("audio", "audio/mpeg");
  await reject("cliente não conclui entrega", () => finish(alice));
  const visible = async (who) =>
    (
      await user(who, "select id from consultation_files where order_id=$1", [
        did,
      ])
    ).rowCount;
  assert.equal(await visible(alice), 0);
  const delivered = async () =>
    Number(
      (
        await user(
          admin,
          "select commercial_metrics(now()-interval '1 day',now()+interval '1 day',$1)->>'completed' as n",
          [service],
        )
      ).rows[0].n,
    );
  const beforeDelivery = await delivered();
  await finish(admin);
  assert.equal(await delivered(), beforeDelivery + 1);
  pass("painel contabiliza uma entrega sem horário");
  assert.equal(await visible(alice), 2);
  assert.equal(await visible(bob), 0);
  assert.equal(
    (await owner.query("select id from appointments where order_id=$1", [did]))
      .rowCount,
    0,
  );
  assert.equal(
    (
      await owner.query(
        "select id from appointments where id=$1 and status='scheduled'",
        [ap],
      )
    ).rowCount,
    1,
  );
  pass(
    "entrega privada concluída sem agendamento e reservas antigas preservadas",
  );
  await reject("entrega não pode ser concluída duas vezes", () =>
    finish(admin),
  );
  await owner.query(
    await readFile("supabase/migrations/202612270014_whatsapp.sql", "utf8"),
  );
  await owner.query(
    "delete from rate_limits;update site_settings set whatsapp='550000000000'",
  );
  const waPlace = (lines, key = randomUUID(), urgent = false) =>
    user(
      alice,
      "select place_whatsapp_checkout($1,'Teste','contato@example.invalid',$2,true,$3) id",
      [JSON.stringify(lines), key, urgent],
    );
  const waReview = (who, id, ref, approve = true) =>
    user(who, "select review_payment($1,$2,$3,$4)", [
      id,
      approve,
      ref,
      approve ? "" : "Crédito não localizado",
    ]);
  const active = (
    await owner.query("select slug,price_cents,id from services where active")
  ).rows;
  assert.equal(active.length, 12);
  assert.equal(active.find((s) => s.slug === "uma-pergunta").price_cents, 3490);
  assert.equal(
    active.some((s) => ["duas-perguntas", "tres-perguntas"].includes(s.slug)),
    false,
  );
  pass("doze serviços, preço de uma pergunta e pacotes ocultos");
  await reject("pacote oculto não pode ser comprado", () =>
    waPlace([
      {
        service: "00000000-0000-4000-8000-000000000002",
        context: "",
        questions: ["um", "dois"],
      },
    ]),
  );
  await reject("rota de checkout anterior desativada", () => delivery([line]));
  await reject("sem preferência do Mercado Pago mesmo pelo backend", () =>
    backend("select claim_mp_checkout($1,$2,$3,'456',true)", [
      did,
      alice,
      randomUUID(),
    ]),
  );
  const wk = randomUUID();
  const wa = (await waPlace([line, line], wk)).rows[0].id;
  assert.equal((await waPlace([line, line], wk)).rows[0].id, wa);
  const waRows = (
    await owner.query(
      "select id,amount_cents,payment_provider,status from orders where cart_id=$1 order by number",
      [wa],
    )
  ).rows;
  assert.equal(waRows.length, 2);
  assert.ok(
    waRows.every(
      (x) =>
        x.payment_provider === "whatsapp" &&
        x.status === "pending" &&
        x.amount_cents === 25000,
    ),
  );
  pass(
    "WhatsApp cria um único carrinho com o preço do banco e aguarda conferência",
  );
  const ref = "TEST-ONLY-WHATSAPP";
  await reject("cliente não pode aprovar o próprio pagamento", () =>
    waReview(alice, wa, ref),
  );
  await reject("sem referência de extrato não aprova", () =>
    waReview(admin, wa, ""),
  );
  await waReview(admin, wa, "", false);
  const waReport = async (status) =>
    (await user(admin, report, [service, "whatsapp", status])).rows[0].v;
  assert.equal((await waReport("rejected")).length, 2);
  assert.equal((await waReport("paid")).length, 0);
  pass("rejeição não gera receita");
  const both = await Promise.allSettled(
    waRows.map((r) => waReview(admin, r.id, ref)),
  );
  if (both.every((r) => r.status === "rejected")) throw both[0].reason;
  assert.equal(both.filter((r) => r.status === "fulfilled").length, 1);
  const wr = await waReport("paid");
  assert.equal(wr.length, 2);
  assert.ok(
    wr.every(
      (r) => r.fee === 0 && r.received === 25000 && r.basket === wr[0].basket,
    ),
  );
  pass("uma aprovação libera o carrinho inteiro e entra uma vez no relatório");
  const singleWa = (await waPlace([line])).rows[0].id;
  await reject("mesma referência não paga outro pedido", () =>
    waReview(admin, singleWa, ref),
  );
  await user(
    admin,
    "select record_refund($1,500,'TEST-WA-REFUND','Estorno parcial')",
    [wa],
  );
  assert.equal((await waReport("partial"))[0].refund, 500);
  pass("estorno de venda via WhatsApp entra no relatório");
  await owner.query("update site_settings set whatsapp=''");
  await reject("não cria pedido com WhatsApp ausente", () => waPlace([line]));
}
