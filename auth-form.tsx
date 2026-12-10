"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "./ui/button";
export function AuthForm({ recovery = false }: { recovery?: boolean }) {
  const router = useRouter();
  const [mode, setMode] = useState(recovery ? "password" : "login");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch("/api/auth", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              mode,
              ...(mode !== "password" ? { email: f.get("email") } : {}),
              ...(mode !== "reset" ? { password: f.get("password") } : {}),
            }),
          });
          const data = await r.json();
          if (!r.ok) throw new Error(data.error);
          setMessage(data.message || "Concluído.");
          if (data.ok) {
            router.push("/conta");
            router.refresh();
          }
        } catch (e) {
          setMessage((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>
        {mode === "login"
          ? "Acesse sua conta"
          : mode === "signup"
            ? "Crie sua conta"
            : mode === "reset"
              ? "Recupere seu acesso"
              : "Defina uma nova senha"}
      </h2>
      {mode !== "password" && (
        <label>
          E-mail
          <input name="email" type="email" autoComplete="email" required />
        </label>
      )}
      {mode !== "reset" && (
        <label>
          Senha
          <input
            name="password"
            type="password"
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
            minLength={10}
            maxLength={128}
            required
          />
          <small>Mínimo de 10 caracteres.</small>
        </label>
      )}
      <p role="status">{message}</p>
      <Button disabled={busy}>
        {busy
          ? "Aguarde…"
          : mode === "signup"
            ? "Criar conta"
            : mode === "reset"
              ? "Enviar recuperação"
              : mode === "password"
                ? "Atualizar senha"
                : "Entrar"}
      </Button>
      {mode !== "password" && (
        <div className="detail-actions">
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setMode(mode === "signup" ? "login" : "signup");
              setMessage("");
            }}
          >
            {mode === "signup" ? "Já tenho uma conta" : "Criar uma conta"}
          </Button>
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setMode(mode === "reset" ? "login" : "reset");
              setMessage("");
            }}
          >
            {mode === "reset" ? "Voltar para entrar" : "Esqueci minha senha"}
          </Button>
        </div>
      )}
    </form>
  );
}
