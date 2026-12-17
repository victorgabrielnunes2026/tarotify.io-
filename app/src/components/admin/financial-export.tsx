"use client";
import { useState } from "react";
import { Download } from "lucide-react";
import { methods, states, type Sale } from "@/lib/financial/types";

export function FinancialExport({
  from,
  to,
  services,
  selected,
}: {
  from: string;
  to: string;
  services: { id: string; name: string }[];
  selected?: string | null;
}) {
  const [busy, setBusy] = useState(false),
    [msg, setMsg] = useState("");
  return (
    <form
      className="platform-form financial-export"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        const form = e.currentTarget;
        const filters = Object.fromEntries(new FormData(form)) as Record<
          "from" | "to" | "service" | "method" | "status",
          string
        >;
        if (filters.from > filters.to) {
          setMsg("A data inicial deve vir antes da final.");
          return;
        }
        setBusy(true);
        setMsg("Conferindo pagamentos…");
        try {
          const res = await fetch(
            "/api/report/financial?" + new URLSearchParams(filters),
            { cache: "no-store" },
          );
          if (!res.ok)
            throw Error(
              [403, 400, 422].includes(res.status)
                ? (await res.text()).slice(0, 120)
                : "Não foi possível gerar o relatório.",
            );
          const rows: Sale[] = await res.json();
          setMsg("Montando a planilha…");
          const { makeReport } = await import("@/lib/financial/excel");
          const file = makeReport(rows, {
            ...filters,
            service: services.find((s) => s.id === filters.service)?.name || "",
          });
          const url = URL.createObjectURL(file);
          const link = document.createElement("a");
          link.href = url;
          link.download =
            "Tarotify-" + filters.from + "-" + filters.to + ".xlsx";
          document.body.append(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 60000);
          setMsg(
            rows.length
              ? "Planilha gerada com " +
                  rows.length +
                  " leitura(s)." +
                  (rows.some((s) => s.paid && s.fee === null)
                    ? " Há taxas não informadas."
                    : "")
              : "Nenhuma leitura no período. Planilha gerada sem vendas.",
          );
        } catch (e) {
          setMsg(
            e instanceof Error
              ? e.message
              : "Falha ao exportar. Tente novamente.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Relatório financeiro em Excel</h2>
      <p>
        Recebimentos pela data de aprovação em Brasília. Para os demais pedidos,
        vale a data de criação. Taxas e estornos acompanham a venda original.
        Sem despesas importadas, a receita líquida não representa lucro.
      </p>
      <fieldset disabled={busy} className="finance-fields">
        <legend>Filtros da planilha</legend>
        <label>
          De
          <input type="date" name="from" required defaultValue={from} />
        </label>
        <label>
          Até
          <input type="date" name="to" required defaultValue={to} />
        </label>
        <label>
          Consulta
          <select name="service" defaultValue={selected || ""}>
            <option value="">Todas</option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Método de pagamento
          <select name="method">
            <option value="">Todos</option>
            {Object.entries(methods).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label>
          Status do pagamento
          <select name="status">
            <option value="">Todos</option>
            {Object.entries(states).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
      </fieldset>
      <button className="button button-primary" disabled={busy}>
        <Download size={18} aria-hidden="true" />
        {busy ? "Gerando Excel…" : "Exportar relatório financeiro"}
      </button>
      <small role="status">
        {msg || "Arquivo .xlsx sem dados pessoais dos clientes."}
      </small>
    </form>
  );
}
