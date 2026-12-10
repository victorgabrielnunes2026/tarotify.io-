import { admin } from "@/lib/supabase/server";
import { money } from "@/lib/utils";
import { dateKey } from "@/lib/platform";
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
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
  const { data, error } = await client.rpc("admin_metrics", {
    p_from: from + "T00:00:00-03:00",
    p_to: upper.toISOString(),
  });
  if (error) throw new Error("Não foi possível carregar os indicadores.");
  const daily = data.daily as { day: string; total: number }[];
  const max = Math.max(1, ...daily.map((d) => d.total));
  return (
    <>
      <h1>Painel financeiro</h1>
      <form className="report-filter">
        <label>
          De
          <input type="date" name="from" defaultValue={from} />
        </label>
        <label>
          Até
          <input type="date" name="to" defaultValue={to} />
        </label>
        <button className="button button-outline">Filtrar período</button>
        <a
          className="button button-outline"
          href={`/api/report?from=${from}&to=${to}`}
        >
          Exportar CSV de pedidos
        </a>
      </form>
      <div className="metrics-grid">
        {[
          ["Pix confirmados", money(data.confirmed_cents)],
          ["Valores pendentes", money(data.pending_cents)],
          ["Clientes cadastrados", data.customers],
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
        <h2>Recebimentos por dia</h2>
        <p>
          Considera a data da conferência manual dos pagamentos aprovados. Os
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
      <div className="info-box">
        Cancelar um pedido não executa um reembolso no Nubank. Confira
        obrigações de atendimento e trate qualquer devolução diretamente no
        banco. Nenhuma aprovação é automática.
      </div>
    </>
  );
}
