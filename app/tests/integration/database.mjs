import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { randomUUID, createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";
import { testMercadoPago } from "./mercadopago.mjs";

const sandbox = process.argv.includes("--mp-sandbox");
const testToken = sandbox ? process.env.TAROTIFY_MP_TEST_TOKEN?.trim() : undefined;
delete process.env.TAROTIFY_MP_TEST_TOKEN;
if (sandbox && !testToken) {
  throw new Error("Credencial de teste ausente. Consulte docs/TESTE-CHECKOUT.md.");
}
const directory =
  process.env.TEST_DATABASE_DIR ||
  path.resolve("../../work/postgres-" + Date.now());
await mkdir(directory, { recursive: true });
const password = randomUUID();
const port = Number(process.env.TEST_DATABASE_PORT || 55439);
const pg = new EmbeddedPostgres({
  databaseDir: directory,
  user: "postgres",
  password,
  port,
  persistent: true,
  initdbFlags: ["--locale=C", "--encoding=UTF8"],
  onLog: () => {},
  onError: () => {},
});
let owner;
let checks = 0;
function pix(cents, { currency = true } = {}) {
  const field = (k, v) => k + String(v.length).padStart(2, "0") + v;
  let value =
    field("00", "01") +
    field("01", "11") +
    field(
      "26",
      field("00", "br.gov.bcb.pix") + field("01", "TEST-ONLY-NOT-A-REAL-KEY"),
    ) +
    field("52", "0000") +
    (currency ? field("53", "986") : "") +
    field("54", (cents / 100).toFixed(2)) +
    field("58", "BR") +
    field("59", "TEST ONLY") +
    field("60", "SAO PAULO") +
    field("62", field("05", "***")) +
    "6304";
  let crc = 0xffff;
  for (const b of Buffer.from(value)) {
    crc ^= b << 8;
    for (let i = 0; i < 8; i++)
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
  }
  return value + crc.toString(16).toUpperCase().padStart(4, "0");
}
const admin = randomUUID(),
  alice = randomUUID(),
  bob = randomUUID();
async function user(id, sql, params = []) {
  const c = new Client({
    host: "127.0.0.1",
    port,
    user: "postgres",
    password,
    database: "postgres",
  });
  await c.connect();
  try {
    await c.query("begin");
    await c.query("set local role authenticated");
    await c.query("select set_config('request.jwt.claim.sub',$1,true)", [id]);
    const r = await c.query(sql, params);
    await c.query("commit");
    return r;
  } catch (e) {
    await c.query("rollback");
    throw e;
  } finally {
    await c.end();
  }
}
async function reject(label, fn) {
  await assert.rejects(fn);
  checks++;
  console.log("PASS", label);
}
function pass(label) {
  checks++;
  console.log("PASS", label);
}
const service = "00000000-0000-4000-8000-000000000004";
async function order(who = alice) {
  const r = await user(
    who,
    "select place_order_v2($1,'Cliente teste','teste@example.invalid','[]','Contexto de teste',$2,true) as id",
    [service, randomUUID()],
  );
  return r.rows[0].id;
}
async function approve(id, reference = randomUUID()) {
  await user(admin, "select review_payment($1,true,$2,'Conferido em teste')", [
    id,
    reference,
  ]);
}
async function token(
  id,
  hash = createHash("sha256").update(randomUUID()).digest("hex"),
) {
  await user(admin, "select issue_booking_token($1,$2)", [id, hash]);
  return hash;
}
try {
  await pg.initialise();
  await pg.start();
  owner = pg.getPgClient();
  await owner.connect();
  await owner.query(
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz default now());create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;",
  );
  await owner.query(
    await readFile("supabase/migrations/202612090001_platform.sql", "utf8"),
  );
  await owner.query(
    "create schema storage; create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]); create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text); alter table storage.objects enable row level security; grant usage on schema storage to authenticated; grant select,insert,delete on storage.objects to authenticated;",
  );
  await owner.query(
    await readFile("supabase/migrations/202612090002_storage.sql", "utf8"),
  );
  await owner.query(await readFile("supabase/seed.sql", "utf8"));
  await owner.query(
    "insert into auth.users(id,email) values($1,'admin@example.invalid'),($2,'alice@example.invalid'),($3,'bob@example.invalid');",
    [admin, alice, bob],
  );
  await owner.query("insert into admin_profiles(user_id) values($1)", [admin]);
  await user(
    admin,
    "select save_service($1,'consulta-completa','Consulta completa','Descrição somente de teste',8000,60,0,true,$2,'TEST ONLY')",
    [service, pix(8000)],
  );
  const legacyId = (
    await user(
      alice,
      "select place_order($1,'Cliente anterior','legado@example.invalid','[]','Pedido anterior à atualização',$2,true) as id",
      [service, randomUUID()],
    )
  ).rows[0].id;
  for (const file of [
    "202612100003_platform_enhancements.sql",
    "202612100004_new_readings.sql",
    "202612100005_private_payment_files.sql",
    "202612120006_operational_security.sql",
    "202612120007_commercial_metrics_mail.sql",
  ])
    await owner.query(await readFile("supabase/migrations/" + file, "utf8"));
  const legacy = (
    await user(
      alice,
      "select amount_cents,base_amount_cents,status from orders where id=$1",
      [legacyId],
    )
  ).rows[0];
  assert.deepEqual(legacy, {
    amount_cents: 8000,
    base_amount_cents: 8000,
    status: "pending",
  });
  pass("atualização preserva pedido anterior e seu preço");
  for (let d = 0; d < 7; d++)
    await user(
      admin,
      "select save_availability(null,$1,'09:00','18:00',true)",
      [d],
    );
  const all = await owner.query(
    "select count(*) filter(where relrowsecurity) as secured,count(*) as total from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r'",
  );
  assert.equal(all.rows[0].secured, all.rows[0].total);
  pass("RLS habilitada em todas as tabelas");
  await reject("cliente não pode conceder permissão administrativa", () =>
    user(alice, "insert into admin_profiles(user_id) values($1)", [alice]),
  );
  await reject("cliente não pode alterar preços", () =>
    user(alice, "update services set price_cents=1 where id=$1", [service]),
  );
  await reject("Pix adulterado é recusado pelo banco de dados", () =>
    user(
      admin,
      "select save_service($1,'consulta-completa','Consulta completa','Descrição somente de teste',8000,60,0,true,$2,'TEST ONLY')",
      [service, pix(700)],
    ),
  );
  const pending = await order();
  const future = new Date();
  future.setUTCDate(future.getUTCDate() + 3);
  future.setUTCHours(12, 0, 0, 0);
  const slot = future.toISOString();
  await reject("agendamento sem pagamento aprovado", () =>
    user(alice, "select book_appointment($1,$2,$3)", [
      pending,
      "a".repeat(64),
      slot,
    ]),
  );
  await reject("cliente não pode aprovar Pix", () =>
    user(alice, "select review_payment($1,true,'FORGED-TRANSFER','')", [
      pending,
    ]),
  );
  await user(alice, "select notify_receipt($1)", [pending]);
  assert.equal(
    (
      await user(alice, "select status from payments where order_id=$1", [
        pending,
      ])
    ).rows[0].status,
    "pending",
  );
  pass("comprovante informado mantém pagamento pendente");
  assert.equal(
    (await user(bob, "select * from orders where id=$1", [pending])).rowCount,
    0,
  );
  pass("cliente não acessa pedido de terceiro");
  await reject("alteração direta do status recusada", () =>
    user(alice, "update orders set status='paid' where id=$1", [pending]),
  );
  await approve(pending, "TRANSFER-UNIQUE-TEST");
  const firstToken = await token(pending);
  assert.equal((await user(alice, "select * from booking_tokens")).rowCount, 0);
  pass("hashes dos links não são legíveis pelos clientes");
  await reject("link roubado não funciona na conta de outro cliente", () =>
    user(bob, "select book_appointment($1,$2,$3)", [pending, firstToken, slot]),
  );
  const month = slot.slice(0, 7) + "-01";
  const slots = await user(alice, "select * from available_slots($1,$2,$3)", [
    pending,
    firstToken,
    month,
  ]);
  assert(slots.rows.some((r) => new Date(r.starts_at).toISOString() === slot));
  pass("lista horários reais com fuso e duração");
  await user(alice, "select book_appointment($1,$2,$3)", [
    pending,
    firstToken,
    slot,
  ]);
  pass("cliente pago agenda uma vez");
  await reject("reutilização do link recusada", () =>
    user(alice, "select book_appointment($1,$2,$3)", [
      pending,
      firstToken,
      new Date(future.getTime() + 3600000).toISOString(),
    ]),
  );
  const race1 = await order(),
    race2 = await order(bob);
  await approve(race1);
  await approve(race2);
  const t1 = await token(race1),
    t2 = await token(race2);
  const raceSlot = new Date(future.getTime() + 3 * 3600000).toISOString();
  const race = await Promise.allSettled([
    user(alice, "select book_appointment($1,$2,$3)", [race1, t1, raceSlot]),
    user(bob, "select book_appointment($1,$2,$3)", [race2, t2, raceSlot]),
  ]);
  assert.equal(race.filter((x) => x.status === "fulfilled").length, 1);
  assert.equal(race.filter((x) => x.status === "rejected").length, 1);
  pass("duas reservas simultâneas: exatamente uma vence");
  const loser = race[0].status === "rejected" ? race1 : race2;
  const loserUser = loser === race1 ? alice : bob;
  const loserToken = loser === race1 ? t1 : t2;
  await reject("sobreposição parcial respeita a duração", () =>
    user(loserUser, "select book_appointment($1,$2,$3)", [
      loser,
      loserToken,
      new Date(future.getTime() + 3 * 3600000 + 15 * 60000).toISOString(),
    ]),
  );
  await reject("intervalo após atendimento também é bloqueado", () =>
    user(loserUser, "select book_appointment($1,$2,$3)", [
      loser,
      loserToken,
      new Date(future.getTime() + 4 * 3600000).toISOString(),
    ]),
  );
  const renewed = await token(loser);
  await reject("novo link revoga o anterior", () =>
    user(loserUser, "select available_slots($1,$2,$3)", [
      loser,
      loserToken,
      month,
    ]),
  );
  const blockStart = new Date(future.getTime() + 5 * 3600000).toISOString();
  const blockEnd = new Date(future.getTime() + 6 * 3600000).toISOString();
  await user(admin, "select add_block($1,$2,'Feriado de teste')", [
    blockStart,
    blockEnd,
  ]);
  await reject("datas bloqueadas recusam reserva", () =>
    user(loserUser, "select book_appointment($1,$2,$3)", [
      loser,
      renewed,
      blockStart,
    ]),
  );
  const another = await order();
  await reject("mesma transferência não aprova dois pedidos", () =>
    approve(another, "TRANSFER-UNIQUE-TEST"),
  );
  await owner.query(
    "update booking_tokens set expires_at=now()-interval '1 second' where token_hash=$1",
    [renewed],
  );
  await reject("link expirado é recusado", () =>
    user(loserUser, "select available_slots($1,$2,$3)", [
      loser,
      renewed,
      month,
    ]),
  );
  await reject("cliente não pode chamar helper privado de reserva", () =>
    user(alice, "select book_internal($1,$2)", [pending, slot]),
  );
  const rescheduleToken = await token(pending);
  await reject("reagendamento ocupado é recusado", () =>
    user(alice, "select book_appointment($1,$2,$3)", [
      pending,
      rescheduleToken,
      raceSlot,
    ]),
  );
  const original = await user(
    alice,
    "select starts_at from appointments where order_id=$1 and status='scheduled'",
    [pending],
  );
  assert.equal(original.rows[0].starts_at.toISOString(), slot);
  pass("falha no reagendamento preserva reserva original");
  const nextSlot = new Date(future.getTime() + 24 * 3600000).toISOString();
  await user(alice, "select book_appointment($1,$2,$3)", [
    pending,
    rescheduleToken,
    nextSlot,
  ]);
  assert.equal(
    (
      await user(
        alice,
        "select count(*)::int as n from appointments where order_id=$1 and status='scheduled'",
        [pending],
      )
    ).rows[0].n,
    1,
  );
  pass("reagendamento válido troca reserva atomicamente");
  await reject("restrição GiST recusa sobreposição mesmo fora da RPC", () =>
    owner.query(
      "insert into appointments(order_id,customer_id,starts_at,ends_at,occupied_until) values($1,$2,$3,$3::timestamptz+interval '30 minutes',$3::timestamptz+interval '40 minutes')",
      [another, alice, nextSlot],
    ),
  );
  const audioPath = pending + "/test-audio.mp3",
    photoPath = pending + "/test-photo.jpg";
  await reject("cliente não pode enviar arquivos privados de entrega", () =>
    user(
      alice,
      "insert into storage.objects(bucket_id,name) values('consultations',$1)",
      [audioPath],
    ),
  );
  await user(
    admin,
    "insert into storage.objects(bucket_id,name) values('consultations',$1),('consultations',$2)",
    [audioPath, photoPath],
  );
  await user(
    admin,
    "select add_consultation_file($1,$2,'audio','teste.mp3','audio/mpeg',100)",
    [pending, audioPath],
  );
  await reject("conclusão exige áudio e foto", () =>
    user(admin, "select complete_order($1)", [pending]),
  );
  await user(
    admin,
    "select add_consultation_file($1,$2,'photo','teste.jpg','image/jpeg',100)",
    [pending, photoPath],
  );
  assert.equal(
    (await user(alice, "select * from storage.objects")).rowCount,
    0,
  );
  pass("cliente não lê arquivos antes da conclusão");
  await user(admin, "select complete_order($1)", [pending]);
  assert.equal(
    (await user(alice, "select * from storage.objects")).rowCount,
    2,
  );
  pass("titular acessa áudio e foto após conclusão");
  assert.equal((await user(bob, "select * from storage.objects")).rowCount, 0);
  pass("terceiro não acessa arquivos concluídos");
  await user(admin, "select cancel_order($1,'Cancelamento de teste')", [loser]);
  await reject("pedido cancelado não recebe link", () => token(loser));

  assert.equal(
    (await owner.query("select count(*)::int as n from services")).rows[0].n,
    14,
  );
  pass("migração preserva catálogo e adiciona sete tiragens");
  await reject("RPC antiga não contorna validação de preço e Pix", () =>
    user(
      alice,
      "select place_order($1,'Cliente teste','teste@example.invalid','[]','',$2,true)",
      [service, randomUUID()],
    ),
  );
  await owner.query("delete from rate_limits");
  const receiptOrder = await order();
  await reject("cliente não pode configurar Pix", () =>
    user(alice, "select save_payment_settings('fraude',true,'')"),
  );
  await reject("cliente não autoriza emergência", () =>
    user(alice, "select authorize_emergency($1,$2)", [alice, service]),
  );
  await user(
    admin,
    "select configure_pix($1,$2,$3,'TEST ONLY',true,true,'Somente testes')",
    [service, pix(8000), pix(12000)],
  );
  await reject("Pix de emergência sem acréscimo é rejeitado", () =>
    user(admin, "select configure_pix($1,$2,$2,'TEST ONLY',true,true,'')", [
      service,
      pix(8000),
    ]),
  );
  const emergency = () =>
    user(
      alice,
      "select place_order_v2($1,'Cliente teste','teste@example.invalid','[]','',$2,true,true) as id",
      [service, randomUUID()],
    );
  await reject("emergência exige autorização administrativa", emergency);
  await user(admin, "select authorize_emergency($1,$2)", [alice, service]);
  const emergencyId = (await emergency()).rows[0].id;
  const emergencyRow = (
    await user(
      alice,
      "select amount_cents,base_amount_cents,is_emergency from orders where id=$1",
      [emergencyId],
    )
  ).rows[0];
  assert.deepEqual(emergencyRow, {
    amount_cents: 12000,
    base_amount_cents: 8000,
    is_emergency: true,
  });
  pass("preço de emergência calculado no banco: exatamente +50%");
  await reject("autorização de emergência não pode ser reutilizada", emergency);
  await user(
    admin,
    "select save_payment_settings('TEST-KEY',false,'Manutenção')",
  );
  await reject("Pix desativado impede novos pedidos", () => order(bob));
  await user(admin, "select save_payment_settings('TEST-KEY',true,'')");
  const receiptPath = receiptOrder + "/receipt.pdf";
  await user(
    alice,
    "insert into storage.objects(bucket_id,name) values('receipts',$1)",
    [receiptPath],
  );
  await reject("terceiro não anexa comprovante ao pedido", () =>
    user(
      bob,
      "insert into storage.objects(bucket_id,name) values('receipts',$1)",
      [receiptOrder + "/forged.pdf"],
    ),
  );
  await user(
    alice,
    "select submit_payment_receipt($1,$2,'teste.pdf','application/pdf',100)",
    [receiptOrder, receiptPath],
  );
  assert.equal(
    (
      await user(bob, "select * from payment_receipts where order_id=$1", [
        receiptOrder,
      ])
    ).rowCount,
    0,
  );
  assert.equal(
    (
      await user(
        bob,
        "select * from storage.objects where bucket_id='receipts'",
      )
    ).rowCount,
    0,
  );
  pass("comprovantes e objetos privados isolados por cliente");
  assert.equal(
    (
      await user(alice, "select status from payments where order_id=$1", [
        receiptOrder,
      ])
    ).rows[0].status,
    "pending",
  );
  pass("comprovante real registrado não aprova pagamento");
  await reject("agendamento direto da conta exige aprovação", () =>
    user(alice, "select customer_booking_link($1,$2)", [
      receiptOrder,
      "b".repeat(64),
    ]),
  );
  await user(
    admin,
    "select review_payment($1,false,'','Crédito não localizado')",
    [receiptOrder],
  );
  const notice = (
    await user(
      alice,
      "select * from notifications where order_id=$1 and event='payment_rejected'",
      [receiptOrder],
    )
  ).rows[0];
  assert(notice.message.includes("Crédito não localizado"));
  assert.equal(
    (
      await user(bob, "select * from notifications where order_id=$1", [
        receiptOrder,
      ])
    ).rowCount,
    0,
  );
  pass("rejeição gera notificação privada com motivo");
  await user(bob, "select read_notification($1)", [notice.id]);
  assert.equal(
    (
      await owner.query("select read_at from notifications where id=$1", [
        notice.id,
      ])
    ).rows[0].read_at,
    null,
  );
  pass("terceiro não marca notificação como lida");
  await user(alice, "select read_notification($1)", [notice.id]);
  assert(
    (
      await user(alice, "select read_at from notifications where id=$1", [
        notice.id,
      ])
    ).rows[0].read_at,
  );
  pass("cliente pode marcar sua notificação como lida");
  await approve(receiptOrder);
  await user(alice, "select customer_booking_link($1,$2)", [
    receiptOrder,
    "c".repeat(64),
  ]);
  pass("aprovação libera link individual pela conta");
  await reject("outra conta não gera link de pedido pago", () =>
    user(bob, "select customer_booking_link($1,$2)", [
      receiptOrder,
      "d".repeat(64),
    ]),
  );
  await user(
    admin,
    "select save_order_note($1,'Nota restrita à administração')",
    [receiptOrder],
  );
  assert.equal(
    (
      await user(alice, "select * from order_admin_notes where order_id=$1", [
        receiptOrder,
      ])
    ).rowCount,
    0,
  );
  pass("observações administrativas não vazam ao cliente");
  await user(
    alice,
    "select update_customer_profile('Nome atualizado','contato@example.invalid')",
  );
  assert.equal(
    (await user(alice, "select name from customers where id=$1", [alice]))
      .rows[0].name,
    "Nome atualizado",
  );
  pass("cliente edita apenas seu perfil");
  await user(admin, "select save_agenda_limits(1,1)");
  await reject("capacidade diária impede outra consulta no mesmo dia", () =>
    user(alice, "select book_appointment($1,$2,$3)", [
      receiptOrder,
      "c".repeat(64),
      slot,
    ]),
  );
  await user(admin, "select save_agenda_limits(20,1)");
  const exceptional = new Date(future.getTime() + 48 * 3600000);
  exceptional.setUTCHours(23, 0, 0, 0);
  const exceptionalEnd = new Date(exceptional.getTime() + 2 * 3600000);
  await user(
    admin,
    "select add_availability_exception($1,$2,'Horário excepcional de teste')",
    [exceptional.toISOString(), exceptionalEnd.toISOString()],
  );
  const slotsEx = await user(alice, "select * from available_slots($1,$2,$3)", [
    receiptOrder,
    "c".repeat(64),
    exceptional.toISOString().slice(0, 7) + "-01",
  ]);
  assert(
    slotsEx.rows.some(
      (r) => r.starts_at.toISOString() === exceptional.toISOString(),
    ),
  );
  pass("disponibilidade excepcional aparece no calendário");
  await user(admin, "select admin_reschedule($1,$2)", [
    receiptOrder,
    exceptional.toISOString(),
  ]);
  pass("admin agenda manualmente pedido pago respeitando disponibilidade");
  await reject("admin não agenda pedido não pago", () =>
    user(admin, "select admin_reschedule($1,$2)", [emergencyId, slot]),
  );
  await reject("cliente não registra reembolso", () =>
    user(
      alice,
      "select record_refund($1,1000,'REFUND-TEST-1','Motivo de teste')",
      [receiptOrder],
    ),
  );
  await reject("reembolso superior ao valor pago é recusado", () =>
    user(
      admin,
      "select record_refund($1,9000,'REFUND-TEST-1','Motivo de teste')",
      [receiptOrder],
    ),
  );
  await user(
    admin,
    "select record_refund($1,1000,'REFUND-TEST-1','Reembolso parcial teste')",
    [receiptOrder],
  );
  await user(
    admin,
    "select record_refund($1,7000,'REFUND-TEST-2','Reembolso integral teste')",
    [receiptOrder],
  );
  assert.equal(
    (
      await user(alice, "select status from payments where order_id=$1", [
        receiptOrder,
      ])
    ).rows[0].status,
    "refunded",
  );
  assert.equal(
    (
      await user(
        alice,
        "select count(*)::int as n from appointments where order_id=$1 and status='scheduled'",
        [receiptOrder],
      )
    ).rows[0].n,
    0,
  );
  pass("reembolso integral cancela agenda e preserva histórico");
  await reject("pedido reembolsado não recebe novo link", () =>
    user(alice, "select customer_booking_link($1,$2)", [
      receiptOrder,
      "e".repeat(64),
    ]),
  );
  const metric = (
    await user(
      admin,
      "select finance_overview(now()-interval '1 day',now()+interval '1 day') as data",
    )
  ).rows[0].data;
  assert.equal(metric.refund_cents, 8000);
  assert(metric.gross_cents > 0);
  pass("financeiro registra recebimentos e devoluções sem incluir pendências");
  await reject("cliente não acessa métricas financeiras", () =>
    user(
      alice,
      "select finance_overview(now()-interval '1 day',now()+interval '1 day')",
    ),
  );
  await user(
    admin,
    "select save_service($1,'consulta-completa','Consulta completa','Descrição somente teste',9000,60,0,true,$2,'TEST ONLY')",
    [service, pix(9000)],
  );
  assert.equal(
    (
      await user(alice, "select amount_cents from orders where id=$1", [
        emergencyId,
      ])
    ).rows[0].amount_cents,
    12000,
  );
  assert.equal(
    (
      await owner.query("select emergency_enabled from services where id=$1", [
        service,
      ])
    ).rows[0].emergency_enabled,
    false,
  );
  pass("mudança de preço preserva pedidos e exige reconfigurar emergência");
  assert(
    (
      await user(
        admin,
        "select * from payment_events where order_id=$1 and status='rejected'",
        [receiptOrder],
      )
    ).rows[0].actor_id === admin,
  );
  pass("histórico de revisão registra administrador responsável");

  assert.equal(
    (await owner.query("select validate_pix(null,8000) as ok")).rows[0].ok,
    false,
  );
  assert.equal(
    (await owner.query("select validate_pix($1,null) as ok", [pix(8000)]))
      .rows[0].ok,
    false,
  );
  pass("validação Pix recusa argumentos nulos");
  await owner.query(
    "update auth.users set email_confirmed_at=null where id=$1",
    [admin],
  );
  await reject("admin sem e-mail confirmado não acessa diagnóstico", () =>
    user(admin, "select operational_diagnostics()"),
  );
  await owner.query(
    "update auth.users set email_confirmed_at=now() where id=$1",
    [admin],
  );
  await reject("cliente não acessa diagnóstico", () =>
    user(alice, "select operational_diagnostics()"),
  );
  await reject("cliente não altera contatos", () =>
    user(alice, "select save_site_settings('fake@example.invalid','','','')"),
  );
  await reject("link social malicioso é recusado", () =>
    user(
      admin,
      "select save_site_settings('test@example.invalid','javascript:alert(1)','','')",
    ),
  );
  await user(
    admin,
    "select save_service_presentation($1,'Categoria editável',2,true,'','Orientação pública')",
    [service],
  );
  assert.equal(
    (await owner.query("select category from services where id=$1", [service]))
      .rows[0].category,
    "Categoria editável",
  );
  pass("categoria editável preserva preços e pedidos");
  await owner.query(
    "update auth.users set email='updated@example.invalid' where id=$1",
    [alice],
  );
  assert.equal(
    (await owner.query("select email from customers where id=$1", [alice]))
      .rows[0].email,
    "updated@example.invalid",
  );
  assert.notEqual(
    (await owner.query("select email from orders where id=$1", [legacyId]))
      .rows[0].email,
    "updated@example.invalid",
  );
  pass("e-mail atualizado sincroniza cliente e preserva snapshot antigo");
  await reject("cliente não acessa capacidade", () =>
    user(alice, "select agenda_capacity(current_date,current_date+1)"),
  );
  const cap = (
    await user(
      admin,
      "select agenda_capacity(current_date+30,current_date+30) as v",
    )
  ).rows[0].v;
  assert(
    cap.minutes >= 0 &&
      cap.free_minutes >= 0 &&
      cap.occupied_minutes <= cap.minutes,
  );
  pass("capacidade real não produz minutos negativos");
  await reject("intervalo excessivo de capacidade recusado", () =>
    user(admin, "select agenda_capacity(current_date,current_date+100)"),
  );
  await reject("cliente não configura e-mail externo", () =>
    user(alice, "select configure_mail(true)"),
  );
  assert.equal(
    (await owner.query("select enabled from mail_settings")).rows[0].enabled,
    false,
  );
  pass("envio comercial nasce desativado");
  await user(admin, "select configure_mail(true)");
  const eventId = randomUUID();
  await owner.query(
    "insert into notifications(id,customer_id,order_id,event,message) values($1,$2,$3,'order_created','Somente teste')",
    [eventId, alice, legacyId],
  );
  const claims = await Promise.all([
    user(admin, "select * from claim_mail()"),
    user(admin, "select * from claim_mail()"),
  ]);
  const jobs = claims.flatMap((x) => x.rows);
  assert.equal(jobs.length, 1);
  pass("dois workers concorrentes não reivindicam o mesmo e-mail");
  await user(admin, "select finish_mail($1,$2,'uncertain')", [
    jobs[0].id,
    jobs[0].claim_id,
  ]);
  await reject("envio incerto não permite repetição automática", () =>
    user(admin, "select retry_mail($1)", [jobs[0].id]),
  );
  assert.equal((await user(admin, "select * from claim_mail()")).rowCount, 0);
  pass("envio incerto não volta à fila");
  await reject("cliente não lê fila externa", () =>
    user(alice, "select claim_mail()"),
  );
  assert.equal((await user(alice, "select * from mail_outbox")).rowCount, 0);
  pass("RLS oculta fila externa do cliente");
  await owner.query(
    "insert into mail_outbox(event_key,customer_id,order_id,event) values('reminder:obsolete',$1,$2,'appointment_reminder')",
    [alice, legacyId],
  );
  assert.equal((await user(admin, "select * from claim_mail()")).rowCount, 0);
  assert.equal(
    (
      await owner.query(
        "select status from mail_outbox where event_key='reminder:obsolete'",
      )
    ).rows[0].status,
    "suppressed",
  );
  pass("lembrete obsoleto não é enviado");
  await owner.query(
    "update auth.users set email_confirmed_at=null where id=$1",
    [alice],
  );
  await owner.query(
    "insert into mail_outbox(event_key,customer_id,order_id,event) values('unconfirmed-test',$1,$2,'order_created')",
    [alice, legacyId],
  );
  assert.equal((await user(admin, "select * from claim_mail()")).rowCount, 0);
  assert.equal(
    (
      await owner.query(
        "select status from mail_outbox where event_key='unconfirmed-test'",
      )
    ).rows[0].status,
    "pending",
  );
  await owner.query(
    "update auth.users set email_confirmed_at=now() where id=$1",
    [alice],
  );
  assert.equal((await user(admin, "select * from claim_mail()")).rowCount, 1);
  pass(
    "destinatário não confirmado aguarda confirmação sem consumir tentativa",
  );
  await reject("setter antigo de QR está revogado", () =>
    user(admin, "select set_pix_image($1,'invalid',false)", [service]),
  );
  await reject("QR validado contra preço antigo é recusado", () =>
    user(admin, "select set_verified_pix_image($1,'invalid',false,$2)", [
      service,
      pix(8000),
    ]),
  );
  await reject("cliente não associa imagem Pix", () =>
    user(alice, "select set_verified_pix_image($1,'invalid',false,$2)", [
      service,
      pix(9000),
    ]),
  );
  await user(admin, "select configure_mail(false)");
  assert.equal(
    (
      await owner.query("select validate_pix($1,8000) as ok", [
        pix(8000, { currency: false }),
      ])
    ).rows[0].ok,
    false,
  );
  pass("Pix com CRC válido mas sem moeda é recusado");
  const filtered = (
    await user(
      admin,
      "select commercial_metrics(now()-interval '1 day',now()+interval '1 day',$1) as v",
      [service],
    )
  ).rows[0].v;
  const empty = (
    await user(
      admin,
      "select commercial_metrics(now()-interval '1 day',now()+interval '1 day',$1) as v",
      [randomUUID()],
    )
  ).rows[0].v;
  assert.equal(filtered.gross_cents, metric.gross_cents);
  assert.equal(filtered.refund_cents, 8000);
  assert.equal(empty.gross_cents, 0);
  assert.equal(empty.refund_cents, 0);
  assert.equal(empty.active_customers, 0);
  pass("filtro financeiro separa serviço e devoluções sem inventar receita");
  // Only synthetic data in this embedded database; rollback preserves earlier fixtures.
  await owner.query("begin");
  try {
    await owner.query("select set_config('request.jwt.claim.sub',$1,true)", [
      admin,
    ]);
    await owner.query(
      "delete from availability; delete from availability_exceptions; delete from blocked_dates",
    );
    await owner.query(
      "insert into availability(weekday,starts_at,ends_at) values(extract(dow from current_date+100),'09:00','12:00'),(extract(dow from current_date+100),'11:00','14:00')",
    );
    await owner.query(
      "insert into blocked_dates(starts_at,ends_at,reason) values(((current_date+100)+time '12:00') at time zone 'America/Sao_Paulo',((current_date+100)+time '13:00') at time zone 'America/Sao_Paulo','Bloqueio sintético')",
    );
    const capacity = (
      await owner.query(
        "select agenda_capacity(current_date+100,current_date+100) as v",
      )
    ).rows[0].v;
    assert.equal(capacity.minutes, 240);
    assert.equal(capacity.free_minutes, 240);
    assert.equal(capacity.occupied_minutes, 0);
    pass("capacidade une faixas sobrepostas e desconta bloqueio uma única vez");
  } finally {
    await owner.query("rollback");
  }
  await testMercadoPago({owner,user,reject,pass,alice,bob,admin,service,testToken});
  if(!sandbox) console.log(
    `RESULTADO: ${checks} verificações passaram em PostgreSQL real. Nenhum serviço externo foi usado.`,
  );
} finally {
  await owner?.end();
  await pg.stop();
}
