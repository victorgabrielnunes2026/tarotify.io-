"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { action } from "@/components/platform-ui";
export function CustomerBooking({
  orderId,
  reschedule = false,
}: {
  orderId: string;
  reschedule?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <>
      <button
        className="button button-primary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await action({ action: "customer_link", order: orderId });
            const url = new URL(r.url);
            router.push(url.pathname + url.hash);
          } catch (e) {
            setError((e as Error).message);
            setBusy(false);
          }
        }}
      >
        {busy
          ? "Abrindo agenda…"
          : reschedule
            ? "Escolher novo horário"
            : "Agendar minha consulta"}
      </button>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </>
  );
}
