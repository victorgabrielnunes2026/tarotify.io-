"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function PaymentFileUpload({
  kind,
  id,
  emergency = false,
}: {
  kind: "receipt" | "qr";
  id: string;
  emergency?: boolean;
}) {
  const [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const file = new FormData(e.currentTarget).get("file");
        if (!(file instanceof File)) return;
        setBusy(true);
        setMessage("");
        try {
          if (file.size > (kind === "qr" ? 5242880 : 10485760))
            throw new Error("Arquivo acima do limite.");
          const call = async (body: object) => {
            const r = await fetch("/api/payment-files", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ kind, id, emergency, ...body }),
            });
            const d = await r.json();
            if (!r.ok) throw new Error(d.error);
            return d;
          };
          const upload = await call({ phase: "prepare" });
          const r = await fetch(upload.signedUrl, {
            method: "PUT",
            headers: { "Content-Type": file.type, "x-upsert": "false" },
            body: file,
          });
          if (!r.ok) throw new Error("Falha no envio. Confira o formato.");
          await call({ phase: "finish", path: upload.path, name: file.name });
          setMessage(
            kind === "receipt"
              ? "Comprovante recebido. O pagamento continua aguardando aprovação manual."
              : "QR conferido: conteúdo igual ao Pix Copia e Cola configurado. Confira também o favorecido no banco.",
          );
          router.refresh();
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {kind === "receipt"
          ? "Enviar comprovante (imagem ou PDF, até 10 MB)"
          : `Enviar imagem do QR ${emergency ? "de emergência" : "normal"} (PNG/JPG até 5 MB e 1 milhão de pixels)`}
        <input
          type="file"
          name="file"
          accept={
            kind === "receipt"
              ? "image/jpeg,image/png,image/webp,application/pdf"
              : "image/jpeg,image/png"
          }
          required
          disabled={busy}
        />
      </label>
      <button className="button button-outline" disabled={busy}>
        {busy ? "Enviando…" : "Enviar arquivo"}
      </button>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
