"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "./ui/button";
export async function action(body: Record<string, unknown>) {
  const response = await fetch("/api/action", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok)
    throw new Error(result.error || "Não foi possível concluir.");
  return result;
}
export function ActionButton({
  body,
  children,
  confirm,
}: {
  body: Record<string, unknown>;
  children: React.ReactNode;
  confirm?: string;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  return (
    <Button
      disabled={busy}
      variant="outline"
      onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true);
        try {
          await action(body);
          toast.success("Atualizado com sucesso.");
          router.refresh();
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Processando…" : children}
    </Button>
  );
}
export function Logout() {
  const router = useRouter();
  return (
    <Button
      variant="ghost"
      onClick={async () => {
        const response = await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ mode: "logout" }),
        });
        if (!response.ok) {
          toast.error("Não foi possível sair da conta. Tente novamente.");
          return;
        }
        router.push("/entrar");
        router.refresh();
      }}
    >
      Sair da conta
    </Button>
  );
}
export function CopyText({
  text,
  label = "Copiar",
}: {
  text: string;
  label?: string;
}) {
  return (
    <Button
      variant="outline"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          toast.success("Copiado.");
        } catch {
          toast.error("Selecione o texto e copie manualmente.");
        }
      }}
    >
      {label}
    </Button>
  );
}
export function PrivacyForm() {
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const f = new FormData(form);
        setBusy(true);
        try {
          await action({
            action: "privacy",
            kind: f.get("kind"),
            message: f.get("message"),
          });
          form.reset();
          toast.success(
            "Solicitação registrada. Acompanhe o retorno pelo contato informado.",
          );
        } catch (e) {
          toast.error((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Suporte e privacidade</h2>
      <label>
        Assunto
        <select name="kind">
          <option value="support">
            Atendimento / remarcação / cancelamento
          </option>
          <option value="access">Acesso aos meus dados</option>
          <option value="correction">Correção de dados</option>
          <option value="deletion">Exclusão dos meus dados</option>
        </select>
      </label>
      <label>
        Mensagem
        <textarea name="message" minLength={5} maxLength={2000} required />
      </label>
      <Button disabled={busy}>
        {busy ? "Enviando…" : "Registrar solicitação"}
      </Button>
    </form>
  );
}
