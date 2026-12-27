"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
export function MercadoPagoReconcile() {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const fields = new FormData(e.currentTarget);
        setBusy(true);
        setMessage("");
        try {
          const res = await fetch("/api/payments/mercadopago/reconcile", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "payment",
              id: String(fields.get("id")).trim(),
            }),
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error);
          setMessage(
            "Conciliação concluída com os dados verificados no Mercado Pago.",
          );
          router.refresh();
        } catch (error) {
          setMessage(
            error instanceof Error ? error.message : "Falha de conexão.",
          );
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Consultar novamente no Mercado Pago</h2>
      <p>
        Confira somente pagamentos anteriores. Esta consulta não gera cobranças.
      </p>
      <label>
        Identificador
        <input name="id" required maxLength={50} />
      </label>
      <Button disabled={busy}>
        {busy ? "Conferindo…" : "Consultar e conciliar"}
      </Button>
      <p role="status">{message}</p>
    </form>
  );
}
