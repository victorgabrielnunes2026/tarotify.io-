import EmbeddedPostgres from "embedded-postgres";
import { Client } from "pg";
import { randomUUID, createHash } from "node:crypto";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import assert from "node:assert/strict";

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
function pix(cents) {
  const field = (k, v) => k + String(v.length).padStart(2, "0") + v;
  let value =
    field("00", "01") +
    field("01", "11") +
    field(
      "26",
      field("00", "br.gov.bcb.pix") + field("01", "TEST-ONLY-NOT-A-REAL-KEY"),
    ) +
    field("52", "0000") +
    field("53", "986") +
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
    "select place_order($1,'Cliente teste','teste@example.invalid','[]','Contexto de teste',$2,true) as id",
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
    "create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key,email text);create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;grant usage on schema auth,public to anon,authenticated;grant execute on function auth.uid() to anon,authenticated;",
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
  console.log(
    `RESULTADO: ${checks} verificações passaram em PostgreSQL real. Nenhum serviço externo foi usado.`,
  );
} finally {
  await owner?.end();
  await pg.stop();
}
