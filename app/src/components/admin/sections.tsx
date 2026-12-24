import { receiptLink, automaticReceipts } from "@/lib/agenda-receipt";
import Link from "next/link";
import { admin } from "@/lib/supabase/server";
import { money } from "@/lib/utils";
import { dateKey, localDate, paymentStatus } from "@/lib/platform";
import { ManageForm, ManageButton } from "@/components/ui/manage-form";
import {
  AvailabilityEditor,
  SettingsEditor,
  BlockEditor,
} from "@/components/admin-forms";
import { PaymentFileUpload } from "@/components/payments/file-upload";
import { ActionButton } from "@/components/platform-ui";
import {
  AdminCalendar,
  type CalendarAppointment,
} from "@/components/admin-calendar";

import { FinancialExport } from "@/components/admin/financial-export";
import { ExportReport } from "@/components/export-report";
import Dashboard from "@/app/admin/page";

type Query = Record<string, string | undefined>;
export async function AdvancedAdminSection({
  section,
  query: q,
}: {
  section: string;
  query: Query;
}) {
  const { client } = await admin();
  if (section === "pix") {
    const [services, instructions, settings, customers] = await Promise.all([
      client.from("services").select("*").order("created_at"),
      client.from("payment_instructions").select("*"),
      client.from("payment_settings").select("*").single(),
      client
        .from("customers")
        .select("id,name,email")
        .order("created_at", { ascending: false })
        .limit(500),
    ]);
    if (
      services.error ||
      instructions.error ||
      settings.error ||
      customers.error
    )
      throw new Error("Erro ao carregar configuração Pix.");
    return (
      <>
        <h1>Emergências e Pix anterior</h1>
        <p>
          Habilite a modalidade em Serviços e{" "}
          <a href="#emergencias">autorize o cliente</a> para uma leitura
          específica.
        </p>
        <details>
          <summary>Configuração antiga do Pix direto</summary>
          <p>
            Cadastre códigos reais gerados no seu banco, com valor exato e
            favorecido conferido. Esta configuração é legada. Novas contratações
            usam o Checkout Pro do Mercado Pago.
          </p>
          <ManageForm
            title="Chave e disponibilidade do Pix"
            op="payment_settings"
            description="A chave fica restrita à administração. O cliente recebe o código Copia e Cola do pedido. Este controle antigo não altera o Checkout Pro."
            fields={[
              {
                name: "p_key",
                label: "Chave Pix",
                value: settings.data.pix_key,
                max: 200,
              },
              {
                name: "p_active",
                label: "Pix direto legado",
                type: "checkbox",
                value: settings.data.active,
              },
              {
                name: "p_instructions",
                label: "Instruções gerais de pagamento",
                type: "textarea",
                value: settings.data.instructions,
                max: 2000,
              },
            ]}
          />
          {services.data.map((s) => {
            const pi = instructions.data.find((x) => x.service_id === s.id);
            return (
              <details className="admin-disclosure" key={s.id}>
                <summary>
                  {s.name} · {money(s.price_cents)}
                </summary>
                <ManageForm
                  title="Códigos e instruções do serviço"
                  op="pix"
                  fixed={{ p_service: s.id }}
                  fields={[
                    {
                      name: "p_beneficiary",
                      label: "Nome do favorecido no banco",
                      value: pi?.beneficiary || "",
                      required: true,
                      max: 120,
                    },
                    {
                      name: "p_payload",
                      label: `Copia e Cola normal · ${money(s.price_cents)}`,
                      type: "textarea",
                      value: pi?.pix_payload || "",
                      max: 1024,
                    },
                    {
                      name: "p_active",
                      label: "Pix ativo para este serviço",
                      type: "checkbox",
                      value: pi?.active ?? false,
                    },
                    {
                      name: "p_emergency",
                      label: `Copia e Cola de emergência · ${money(Math.round(s.price_cents * 1.5))}`,
                      type: "textarea",
                      value: pi?.emergency_payload || "",
                      max: 1024,
                    },
                    {
                      name: "p_enabled",
                      label:
                        "Permitir emergência após autorização de disponibilidade",
                      type: "checkbox",
                      value: s.emergency_enabled,
                    },
                    {
                      name: "p_instructions",
                      label: "Instruções deste serviço",
                      type: "textarea",
                      value: pi?.instructions || "",
                      max: 2000,
                    },
                  ]}
                />
                <p>
                  Salve os códigos primeiro. Depois envie a imagem
                  correspondente do Nubank. A imagem deve conter exatamente o
                  mesmo valor e destino do Copia e Cola. Alterar o código remove
                  a associação da imagem para novos pedidos.
                </p>
                <PaymentFileUpload kind="qr" id={s.id} />
                {pi?.qr_path && (
                  <a
                    className="text-link"
                    href={`/api/payment-files?kind=qr&id=${s.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ver QR normal cadastrado
                  </a>
                )}
                {s.emergency_enabled && (
                  <>
                    <PaymentFileUpload kind="qr" id={s.id} emergency />
                    {pi?.emergency_qr_path && (
                      <a
                        className="text-link"
                        href={`/api/payment-files?kind=qr&id=${s.id}&emergency=1`}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Ver QR de emergência
                      </a>
                    )}
                  </>
                )}
              </details>
            );
          })}
        </details>
        <h2 id="emergencias">Autorizações de emergência</h2>
        <ManageForm
          title="Autorizar emergência por identificador"
          description="Para clientes fora da lista recente. Copie o identificador exibido na área Clientes."
          op="emergency"
          fields={[
            {
              name: "p_customer",
              label: "Identificador do cliente (UUID)",
              required: true,
            },
            {
              name: "p_service",
              label: "Serviço",
              type: "select",
              required: true,
              options: [
                { value: "", label: "Selecione" },
                ...services.data
                  .filter((s) => s.emergency_enabled)
                  .map((s) => ({ value: s.id, label: s.name })),
              ],
            },
          ]}
        />
        <ManageForm
          title="Autorizar contratação de emergência"
          description="Confirme a disponibilidade com o cliente antes de autorizar. Permissão válida por 24 horas, para um único pedido com acréscimo de 50%. Não reserva horário nem aprova pagamento. Seleção dos 500 clientes mais recentes. Use o identificador do cliente abaixo se não aparecer na lista."
          op="emergency"
          fields={[
            {
              name: "p_customer",
              label: "Cliente",
              type: "select",
              required: true,
              options: [
                { value: "", label: "Selecione" },
                ...customers.data.map((c) => ({
                  value: c.id,
                  label: `${c.name || "Sem nome"} · ${c.email}`,
                })),
              ],
            },
            {
              name: "p_service",
              label: "Serviço",
              type: "select",
              required: true,
              options: [
                { value: "", label: "Selecione" },
                ...services.data
                  .filter((s) => s.emergency_enabled)
                  .map((s) => ({ value: s.id, label: s.name })),
              ],
            },
          ]}
        />
      </>
    );
  }
  if (section === "disponibilidade") {
    const [weekly, settings, blocks, exceptions] = await Promise.all([
      client.from("availability").select("*").order("weekday"),
      client.from("scheduling_settings").select("*").single(),
      client
        .from("blocked_dates")
        .select("*")
        .gte("ends_at", new Date().toISOString())
        .order("starts_at"),
      client
        .from("availability_exceptions")
        .select("*")
        .eq("active", true)
        .gte("ends_at", new Date().toISOString())
        .order("starts_at"),
    ]);
    if (weekly.error || settings.error || blocks.error || exceptions.error)
      throw new Error("Erro ao carregar disponibilidade.");
    return (
      <>
        <h1>Disponibilidade</h1>
        <p>
          Horários em America/Sao_Paulo. Para almoço, cadastre duas faixas no
          mesmo dia, como 09:00–12:00 e 13:00–18:00. Durações são editadas em
          Serviços.
        </p>
        <SettingsEditor settings={settings.data} />
        <ManageForm
          title="Capacidade diária e emergência"
          op="agenda_limits"
          fields={[
            {
              name: "p_daily",
              label: "Limite de consultas por dia",
              type: "number",
              min: 1,
              max: 100,
              value: settings.data.daily_limit,
              required: true,
            },
            {
              name: "p_emergency_lead",
              label: "Antecedência mínima para emergência (horas)",
              type: "number",
              min: 0,
              max: 720,
              value: settings.data.emergency_lead_hours,
              required: true,
            },
          ]}
        />
        <h2>Faixas semanais</h2>
        {weekly.data.map((w) => (
          <details className="admin-disclosure" key={w.id}>
            <summary>
              {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"][w.weekday]} ·{" "}
              {w.starts_at}–{w.ends_at} · {w.active ? "ativo" : "inativo"}
            </summary>
            <AvailabilityEditor row={w} />
          </details>
        ))}
        <AvailabilityEditor />
        <BlockEditor />
        {blocks.data.map((b) => (
          <div className="order-row" key={b.id}>
            <div>
              <strong>{b.reason}</strong>
              <p>
                {localDate(b.starts_at)} — {localDate(b.ends_at)}
              </p>
            </div>
            <ActionButton
              body={{ action: "unblock", id: b.id }}
              confirm="Remover este bloqueio?"
            >
              Remover
            </ActionButton>
          </div>
        ))}
        <ManageForm
          title="Disponibilidade excepcional"
          description="Abre uma faixa em uma data específica. Início e fim devem estar no mesmo dia. Bloqueios e consultas existentes continuam tendo prioridade."
          op="exception"
          fields={[
            {
              name: "p_start",
              label: "Início",
              type: "datetime-local",
              required: true,
            },
            {
              name: "p_end",
              label: "Fim",
              type: "datetime-local",
              required: true,
            },
            { name: "p_reason", label: "Motivo", required: true, max: 200 },
          ]}
        />
        {exceptions.data.map((e) => (
          <div className="order-row" key={e.id}>
            <div>
              <strong>{e.reason}</strong>
              <p>
                {localDate(e.starts_at)} — {localDate(e.ends_at)}
              </p>
            </div>
            <ManageButton body={{ op: "deactivate_exception", p_id: e.id }}>
              Desativar
            </ManageButton>
          </div>
        ))}
      </>
    );
  }
  if (section === "agenda") {
    const today = dateKey(new Date().toISOString());
    const from = validDate(q.from) ? q.from : today.slice(0, 7) + "-01";
    const end = new Date(today + "T12:00:00Z");
    end.setUTCMonth(end.getUTCMonth() + 3);
    const to = validDate(q.to) ? q.to : end.toISOString().slice(0, 10);
    const [appointments, orders, destination] = await Promise.all([
      client
        .from("appointments")
        .select(
          "*,orders(number,name,service_name,duration_minutes,amount_cents,payments(status),order_admin_notes(body)),agenda_receipts(state)",
        )
        .gte("starts_at", from + "T00:00:00-03:00")
        .lte("starts_at", to + "T23:59:59.999-03:00")
        .order("starts_at")
        .limit(1000),
      client
        .from("orders")
        .select(
          "id,number,name,service_name,requested_start,duration_minutes,is_emergency",
        )
        .eq("status", "paid")
        .not("requested_start", "is", null)
        .order("requested_start", { ascending: true, nullsFirst: false })
        .limit(500),
      client.from("agenda_destination").select("phone").maybeSingle(),
    ]);
    if (appointments.error || orders.error)
      throw new Error("Erro ao carregar agenda.");
    return (
      <>
        <h1>Agenda de consultas</h1>
        <p className="info-box">
          As novas leituras são entregues em até 48 horas após a confirmação do
          pagamento.{" "}
          <Link href="/admin/pedidos?status=paid" className="text-link">
            Ver pedidos pagos para entrega
          </Link>
        </p>
        <section className="request-panel" aria-label="Horários solicitados">
          <h2>
            Solicitações pagas ·{" "}
            {orders.data.filter((o) => o.requested_start).length}
          </h2>
          <p>
            Confira o horário de Brasília. A vaga fica reservada ao confirmar.
            Se houver conflito, combine outro horário com o cliente e peça que
            atualize a solicitação na conta.
          </p>
          {orders.data
            .filter((o) => o.requested_start)
            .map((o) => (
              <div key={o.id} className="order-row">
                <div>
                  <strong>
                    {localDate(o.requested_start)} · {o.duration_minutes} min
                  </strong>
                  <p>
                    {o.service_name}
                    {o.is_emergency ? " · Emergência" : ""}
                  </p>
                  <Link className="text-link" href={"/admin/pedidos/" + o.id}>
                    #{o.number} · {o.name}
                  </Link>
                </div>
                {Date.parse(o.requested_start) > new Date().getTime() ? (
                  <ActionButton
                    body={{
                      action: "confirm_request",
                      order: o.id,
                      start: o.requested_start,
                    }}
                    confirm={
                      "Confirmar #" +
                      o.number +
                      " em " +
                      localDate(o.requested_start) +
                      "?"
                    }
                  >
                    Confirmar horário
                  </ActionButton>
                ) : (
                  <span>Horário vencido · solicite outra data</span>
                )}
              </div>
            ))}
        </section>
        <section
          className="request-panel"
          aria-label="Comprovantes de agendamento"
        >
          <h2>Comprovantes · WhatsApp</h2>
          <p>
            {!destination.data
              ? "Destino ainda não configurado."
              : automaticReceipts()
                ? "Envio automático ativado. A aceitação pela Meta não garante a entrega."
                : "Envio manual. Abra o comprovante e pressione Enviar no WhatsApp."}{" "}
            Aparecem aqui os agendamentos confirmados pela administração no
            período abaixo.
          </p>
          {appointments.data
            .filter((a) => a.status === "scheduled")
            .map((a) => {
              const receipt = Array.isArray(a.agenda_receipts)
                ? a.agenda_receipts[0]
                : a.agenda_receipts;
              const order = Array.isArray(a.orders) ? a.orders[0] : a.orders;
              if (!receipt || !order) return null;
              const link = receiptLink(
                destination.data?.phone || "",
                order.number,
                a.starts_at,
              );
              return (
                <div className="order-row" key={a.id}>
                  <div>
                    <strong>
                      #{order.number} · {localDate(a.starts_at)}
                    </strong>
                    <p>
                      {receipt.state === "accepted"
                        ? "Aceito pela Meta"
                        : receipt.state === "failed"
                          ? "Falha no envio"
                          : receipt.state === "ready"
                            ? "Pronto para enviar"
                            : "Envio não confirmado. Confira antes de reenviar."}
                    </p>
                  </div>
                  {link && receipt.state !== "accepted" && (
                    <a
                      className="button button-outline"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={link}
                    >
                      Abrir comprovante no WhatsApp
                    </a>
                  )}
                </div>
              );
            })}
        </section>
        <PeriodFilter from={from} to={to} />
        <AdminCalendar
          appointments={appointments.data as unknown as CalendarAppointment[]}
        />
        <p className="detail-note">
          Até 1.000 registros no período carregado. Ajuste as datas acima para
          consultar outros meses. Horários de São Paulo.
        </p>

        <Link className="text-link" href="/admin/disponibilidade">
          Configurar disponibilidade e bloqueios
        </Link>
      </>
    );
  }
  if (section === "configuracoes")
    return (
      <>
        <h1>Configurações</h1>
        <section className="platform-form">
          <h2>Atendimento Tarotify</h2>
          <p>
            Consultas somente por foto + áudio. Horário solicitado na compra e
            confirmado pela administração após pagamento verificado. Emergências
            têm acréscimo de 50%.
          </p>
          <p>Contato: tarotify7@gmail.com · redes sociais: @tarotify__</p>
          <p>Fuso horário: America/Sao_Paulo.</p>
          <div className="detail-actions">
            <Link href="/admin/pix">Pix e instruções</Link>
            <Link href="/admin/disponibilidade">Regras da agenda</Link>
            <Link href="/admin/servicos">Preços e durações</Link>
            <Link href="/admin/privacidade">Suporte e privacidade</Link>
          </div>
          <p>
            Administradores são autorizados pelo responsável no Supabase. As
            origens confiáveis e as chaves públicas de conexão são configuradas
            nas variáveis da hospedagem.
          </p>
        </section>
      </>
    );
  const today = dateKey(new Date().toISOString()),
    from = validDate(q.from) ? q.from : today.slice(0, 7) + "-01",
    to = validDate(q.to) ? q.to : today;
  if (section === "relatorios")
    return (
      <>
        <h1>Relatórios</h1>
        <FinancialExport
          key={from + to}
          from={from}
          to={to}
          services={
            (await client.from("services").select("id,name").order("name"))
              .data || []
          }
        />
        <PeriodFilter from={from} to={to} />
        <section className="platform-form">
          <h2>Exportação CSV</h2>
          <p>
            Pedidos criados no período, com pagamento, horário e reembolsos
            registrados. A exportação é restrita a administradores.
          </p>
          <ExportReport from={from} to={to} />
        </section>
      </>
    );
  if (section === "financeiro")
    return (
      <>
        <Dashboard searchParams={Promise.resolve(q)} />
        <PaymentMovements query={q} from={from} to={to} />
      </>
    );
  return (
    <>
      <h1>Pagamentos</h1>
      <PaymentMovements query={q} from={from} to={to} />
    </>
  );
}
function validDate(s?: string): s is string {
  return (
    !!s &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    !Number.isNaN(Date.parse(s + "T12:00:00Z"))
  );
}
export function PeriodFilter({ from, to }: { from: string; to: string }) {
  return (
    <form className="report-filter">
      <label>
        De
        <input type="date" name="from" defaultValue={from} required />
      </label>
      <label>
        Até
        <input type="date" name="to" defaultValue={to} required />
      </label>
      <button className="button button-outline">Carregar período</button>
    </form>
  );
}
async function PaymentMovements({
  query: q,
  from,
  to,
}: {
  query: Query;
  from: string;
  to: string;
}) {
  const { client } = await admin();
  const page = Math.max(0, Math.min(10000, Number(q.page) || 0));
  const services = await client
    .from("services")
    .select("id,name")
    .order("name");
  let request = client
    .from("payments")
    .select(
      "*,orders!inner(id,number,name,service_name,service_id,refunds(amount_cents,created_at))",
      { count: "exact" },
    )
    .gte(
      q.payment === "confirmed" ? "reviewed_at" : "created_at",
      from + "T00:00:00-03:00",
    )
    .lte(
      q.payment === "confirmed" ? "reviewed_at" : "created_at",
      to + "T23:59:59.999-03:00",
    )
    .order("created_at", { ascending: false })
    .range(page * 30, page * 30 + 29);
  if (q.status && Object.keys(paymentStatus).includes(q.status))
    request = request.eq("status", q.status);
  if (q.payment === "confirmed")
    request = request.in("status", ["approved", "refunded"]);
  if (q.q)
    request = request.ilike(
      "orders.name",
      `%${q.q.replace(/[%_]/g, "").slice(0, 100)}%`,
    );
  if (q.service && /^[a-f0-9-]{36}$/.test(q.service))
    request = request.eq("orders.service_id", q.service);
  const { data, error, count } = await request;
  if (error || services.error)
    throw new Error("Erro ao carregar movimentações.");
  const next = new URLSearchParams(
    Object.entries(q).filter((v): v is [string, string] => !!v[1]),
  );
  next.set("from", from);
  next.set("to", to);
  const href = (n: number) => {
    const p = new URLSearchParams(next);
    p.set("page", String(n));
    return `?${p}`;
  };
  return (
    <section className="platform-form">
      <h2>Movimentações financeiras</h2>
      <form className="report-filter">
        <label>
          De
          <input name="from" type="date" defaultValue={from} />
        </label>
        <label>
          Até
          <input name="to" type="date" defaultValue={to} />
        </label>
        <label>
          Período por
          <select name="payment" defaultValue={q.payment || ""}>
            <option value="">Criação do pagamento</option>
            <option value="confirmed">Data da aprovação</option>
          </select>
        </label>
        <label>
          Cliente
          <input name="q" defaultValue={q.q} />
        </label>
        <label>
          Serviço
          <select name="service" defaultValue={q.service || ""}>
            <option value="">Todos</option>
            {services.data.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status
          <select name="status" defaultValue={q.status || ""}>
            <option value="">Todos</option>
            {Object.entries(paymentStatus).map(([v, l]) => (
              <option key={v} value={v}>
                {l}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-outline">Filtrar</button>
      </form>
      <p>{count || 0} pagamentos encontrados.</p>
      {data.map((p) => (
        <Link
          className="order-row"
          key={p.id}
          href={`/admin/pedidos/${p.order_id}`}
        >
          <div>
            <strong>
              #{p.orders.number} · {p.orders.name}
            </strong>
            <p>
              {p.orders.service_name} · {paymentStatus[p.status]}
            </p>
            <small>{localDate(p.reviewed_at || p.created_at)}</small>
            {p.orders.refunds?.length > 0 && (
              <p>
                Reembolsado:{" "}
                {money(
                  p.orders.refunds.reduce(
                    (n: number, r: { amount_cents: number }) =>
                      n + r.amount_cents,
                    0,
                  ),
                )}
              </p>
            )}
          </div>
          <strong>{money(p.amount_cents)}</strong>
        </Link>
      ))}
      <nav className="detail-actions" aria-label="Paginação de pagamentos">
        {page > 0 && <Link href={href(page - 1)}>Anterior</Link>}
        {(count || 0) > (page + 1) * 30 && (
          <Link href={href(page + 1)}>Próxima</Link>
        )}
      </nav>
    </section>
  );
}
