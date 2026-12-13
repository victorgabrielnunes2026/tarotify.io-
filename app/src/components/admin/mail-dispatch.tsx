"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function MailDispatch({ enabled }: { enabled: boolean }) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <div>
      <button
        className="button button-outline"
        disabled={!enabled || busy}
        onClick={async () => {
          if (
            !confirm(
              "Enviar até cinco notificações reais aos destinatários da fila?",
            )
          )
            return;
          setBusy(true);
          try {
            const response = await fetch("/api/mail", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "dispatch" }),
            });
            const data = await response.json();
            setMessage(
              response.ok
                ? `Aceitos: ${data.sent}; rejeitados: ${data.failed}; incertos: ${data.uncertain}.`
                : data.error,
            );
            router.refresh();
          } catch {
            setMessage(
              "Falha na comunicação. Confira a fila antes de tentar novamente.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Processando…" : "Processar lote de e-mails"}
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
