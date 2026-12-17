"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AvailabilityPreview } from "../availability-preview";
import { action } from "../platform-ui";
import { Button } from "../ui/button";
export function ChangeRequest({
  order,
  name,
}: {
  order: string;
  name: string;
}) {
  const [time, pick] = useState(""),
    [busy, setBusy] = useState(false),
    [msg, message] = useState("");
  const router = useRouter();
  return (
    <details>
      <summary>Solicitar outro horário</summary>
      <fieldset disabled={busy} className="cart-reading">
        <AvailabilityPreview
          order={order}
          name={name}
          selected={time}
          choose={(value) => {
            pick(value);
            message("");
          }}
        />
        <Button
          type="button"
          disabled={!time || busy}
          onClick={async () => {
            setBusy(true);
            try {
              await action({ action: "request_change", order, start: time });
              pick("");
              message(
                "Solicitação alterada. Aguarde a confirmação da Tarotify.",
              );
              router.refresh();
            } catch (e) {
              message((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {busy ? "Salvando…" : "Salvar novo horário"}
        </Button>
        {msg && <p role="status">{msg}</p>}
      </fieldset>
    </details>
  );
}
