"use client";
import { useState } from "react";
import { csvCell } from "@/lib/csv";

export function ExportReport({ from, to }: { from: string; to: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <span>
      <button
        type="button"
        className="button button-outline"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const parts: BlobPart[] = [
              "\ufeffpedido,servico,nome,email,contato,valor_centavos,status,criado_em,pagamento,agendamentos,reembolsos\r\n",
            ];
            let after = "0",
              snapshot = "";
            do {
              const q = new URLSearchParams({ from, to, after, snapshot });
              const r = await fetch(`/api/report?${q}`, { cache: "no-store" });
              if (!r.ok)
                throw new Error(
                  "Não foi possível exportar. Verifique sua sessão e tente novamente.",
                );
              const data = await r.json();
              snapshot = data.snapshot;
              for (const row of data.rows)
                parts.push(
                  [
                    row.number,
                    row.service_name,
                    row.name,
                    row.email,
                    row.contact,
                    row.amount_cents,
                    row.status,
                    row.created_at,
                    JSON.stringify(row.payments),
                    JSON.stringify(row.appointments),
                    JSON.stringify(row.refunds),
                  ]
                    .map(csvCell)
                    .join(",") + "\r\n",
                );
              after = data.next_after;
            } while (after);
            const url = URL.createObjectURL(
              new Blob(parts, { type: "text/csv;charset=utf-8" }),
            );
            const a = document.createElement("a");
            a.href = url;
            a.download = `tarotify-${from}-${to}.csv`;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 60000);
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Preparando relatório…" : "Exportar CSV de pedidos"}
      </button>
      {error && (
        <span className="form-error" role="alert">
          {error}
        </span>
      )}
    </span>
  );
}
