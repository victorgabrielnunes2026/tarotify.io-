"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { fromZonedTime } from "date-fns-tz";
import { action } from "@/components/platform-ui";
export function ManualBooking({
  orders,
}: {
  orders: { id: string; number: number; name: string; service_name: string }[];
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        setBusy(true);
        try {
          await action({
            action: "reschedule",
            order: f.get("order"),
            start: fromZonedTime(
              String(f.get("start")),
              "America/Sao_Paulo",
            ).toISOString(),
          });
          setMessage("Agendamento confirmado.");
          router.refresh();
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h3>Agendar manualmente um pedido aprovado</h3>
      <p>
        Respeita duração, disponibilidade, intervalos e pagamento aprovado.
        Todas as alterações ficam na auditoria.
      </p>
      <label>
        Pedido
        <select name="order" required>
          <option value="">Selecione</option>
          {orders.map((o) => (
            <option value={o.id} key={o.id}>
              #{o.number} · {o.name} · {o.service_name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Início · America/Sao_Paulo
        <input type="datetime-local" name="start" required />
      </label>
      <button className="button button-primary" disabled={busy}>
        {busy ? "Agendando…" : "Confirmar agendamento"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
