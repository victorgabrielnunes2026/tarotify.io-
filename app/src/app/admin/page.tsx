import Link from "next/link";
import { localDate } from "@/lib/platform";
import { FinancialExport } from "@/components/admin/financial-export";
import { ExportReport } from "@/components/export-report";
import { admin } from "@/lib/supabase/server";
import { money } from "@/lib/utils";
import { dateKey } from "@/lib/platform";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string; service?: string }>;
}) {
  const { client } = await admin();
  const q = await searchParams;
  const today = dateKey(new Date().toISOString());
  const from =
    q.from && /^\d{4}-\d{2}-\d{2}$/.test(q.from)
      ? q.from
      : today.slice(0, 7) + "-01";
  const to = q.to && /^\d{4}-\d{2}-\d{2}$/.test(q.to) ? q.to : today;
  const upper = new Date(to + "T23:59:59.999-03:00");
  if (!Number.isFinite(upper.getTime()) || from > to)
    return <p role="alert">Selecione um período válido.</p>;
  const selected =
    q.service && /^[0-9a-f-]{36}$/.test(q.service) ? q.service : null;
  const { data: serviceOptions } = await client
    .from("services")
    .select("id,name")
    .order("name");
  const { data: capacity, error: capacityError } = await client.rpc(
    "agenda_capacity",
    { p_from: from, p_to: to },
  );
  const { data, error } = await client.rpc("commercial_metrics", {
    p_service: selected,
    p_from: from + "T00:00:00-03:00",
    p_to: upper.toISOString(),
  });
  if (error) throw new Error("Não foi possível carregar os indicadores.");
  const { data: upcoming, error: agendaError } = await client
    .from("appointments")
    .select("id,order_id,starts_at,orders(name,service_name)")
    .eq("status", "scheduled")
    .gte("starts_at", new Date().toISOString())
    .order("starts_at")
    .limit(8);
  if (agendaError)
    throw new Error("Não foi possível carregar os próximos atendimentos.");
  const top = data.top_services as {
    service_name: string;
    count: number;
    total: number;
  }[];
  const salesMax = Math.max(1, ...top.map((d) => d.count));
  const daily = data.daily as { day: string; total: number }[];
  const max = Math.max(1, ...daily.map((d) => d.total));
  return (
    <>
      <h1>Visão geral e financeiro</h1>
      <Link className="text-link" href="/admin/pedidos?status=paid">
        Ver leituras pagas para entrega em até 48 horas
      </Link>
      <p>
        <Link href="/admin/diagnostico" className="button button-outline">
          Central de pendências e diagnóstico
        </Link>
      </p>
      <form className="report-filter">
        <label>
          De
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label>
          Até
          <input type="date" name="to" defaultValue={to} />
        </label>
        <label>
          Serviço
          <select name="service" defaultValue={selected || ""}>
            <option value="">Todos</option>
            {serviceOptions?.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <button className="button button-outline">Filtrar período</button>
        <ExportReport from={from} to={to} />
      </form>
      <FinancialExport
        key={[from, to, selected].join("/")}
        from={from}
        to={to}
        services={serviceOptions || []}
        selected={selected}
      />
      <div className="metrics-grid">
        {[
          ["Recebido hoje", money(data.today_cents)],
          ["Recebido neste mês", money(data.month_cents)],
          ["Recebido neste ano", money(data.year_cents)],
          ["Receita bruta no período", money(data.gross_cents)],
          ["Reembolsos no período", money(data.refund_cents)],
          [
            "Saldo de recebimentos e devoluções no período",
            money(data.gross_cents - data.refund_cents),
          ],
          ["Ticket médio no período", money(data.average_cents)],
          ["Pagamentos confirmados no período", data.approved_count],
          ["Pedidos aguardando aprovação", data.pending_count],
          ["Consultas canceladas", data.cancelled_count],
          ["Valores pendentes", money(data.pending_cents)],
          ["Clientes cadastrados (total)", data.customers],
          [
            "Clientes com pagamento no período e serviço",
            data.active_customers,
          ],
          [
            "Clientes com duas ou mais compras no período e serviço",
            data.recurring_customers,
          ],
          ["Consultas agendadas", data.scheduled],
          ["Consultas concluídas no período", data.completed],
        ].map(([label, value]) => (
          <div className="metric" key={String(label)}>
            <span>{label}</span>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      <section className="platform-form">
        <h2>Ocupação da agenda</h2>
        {capacityError ? (
          <p>Selecione até 93 dias para calcular capacidade.</p>
        ) : (
          <p>
            {capacity.minutes} minutos de expediente após bloqueios;{" "}
            {capacity.occupied_minutes} ocupados, incluindo intervalo;{" "}
            {capacity.free_minutes} livres. Ocupação:{" "}
            {capacity.occupancy_percent === null
              ? "sem expediente"
              : `${capacity.occupancy_percent}%`}
            .
          </p>
        )}
        <p>
          Capacidade de todos os serviços, calculada pela união das faixas
          reais, sem duplicar sobreposições. Minutos livres não equivalem a
          horários reserváveis: duração, antecedência e limite diário ainda se
          aplicam.
        </p>
      </section>
      <section className="platform-form">
        <h2>Recebimentos por dia</h2>
        <p>
          Considera a data da confirmação dos pagamentos aprovados. Os
          indicadores de clientes e agenda são totais atuais.
        </p>
        {!daily.length && <p>Nenhum pagamento confirmado no período.</p>}
        {daily.map((d) => (
          <div className="revenue-row" key={d.day}>
            <span>{d.day}</span>
            <div className="revenue-track">
              <div style={{ width: `${(d.total / max) * 100}%` }} />
            </div>
            <strong>{money(d.total)}</strong>
          </div>
        ))}
      </section>
      <section className="platform-form">
        <h2>Vendas por serviço</h2>
        {!top.length && <p>Nenhuma venda confirmada no período.</p>}
        {top.map((t) => (
          <div className="revenue-row" key={t.service_name}>
            <span>{t.service_name}</span>
            <div className="revenue-track">
              <div style={{ width: `${(t.count / salesMax) * 100}%` }} />
            </div>
            <strong>
              {t.count} · {money(t.total)}
            </strong>
          </div>
        ))}
      </section>
      <section className="platform-form">
        <h2>Próximos atendimentos</h2>
        {!upcoming?.length && <p>Nenhum atendimento futuro confirmado.</p>}
        {upcoming?.map((a) => (
          <Link
            className="order-row"
            href={`/admin/pedidos/${a.order_id}`}
            key={a.id}
          >
            <div>
              <strong>{localDate(a.starts_at)}</strong>
              <p>
                {
                  (
                    a.orders as unknown as {
                      name: string;
                      service_name: string;
                    }
                  ).name
                }{" "}
                ·{" "}
                {(a.orders as unknown as { service_name: string }).service_name}
              </p>
            </div>
            <span>Abrir pedido</span>
          </Link>
        ))}
      </section>
      <div className="info-box">
        Receitas brutas incluem pagamentos confirmados, inclusive quando
        posteriormente reembolsados. Devoluções são subtraídas pela data de
        registro. Pedidos pendentes não são receita. Os indicadores de hoje, mês
        e ano usam o calendário de São Paulo; os demais seguem o filtro
        indicado. O filtro por serviço aplica-se à receita, devoluções, ticket,
        clientes compradores, vendas e consultas concluídas do período.
        Hoje/mês/ano e pendências são totais gerais. CSV mantém seu próprio
        período de criação e inclui todos os serviços. Não há cálculo líquido de
        taxas bancárias desconhecidas.
        <br />
        Cancelar um pedido não executa um reembolso no provedor de pagamento.
        Confira obrigações de atendimento e trate qualquer devolução diretamente
        no banco. Nenhuma aprovação é automática.
      </div>
    </>
  );
}
