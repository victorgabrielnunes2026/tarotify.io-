"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import type { Service } from "@/lib/types";
import { money } from "@/lib/utils";
import { PaymentOptions } from "@/components/payments/payment-options";
import { Button } from "./ui/button";
import { action } from "./platform-ui";
export function CheckoutForm({
  service,
  email,
  enabled = true,
}: {
  service: Service;
  email: string;
  enabled?: boolean;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [key, setKey] = useState("");
  const [emergency, setEmergency] = useState(false);
  return (
    <form
      className="platform-form"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!enabled) return;
        setBusy(true);
        setError("");
        const f = new FormData(e.currentTarget);
        const currentKey = key || crypto.randomUUID();
        setKey(currentKey);
        try {
          const r = await action({
            action: "order",
            service: service.id,
            name: f.get("name"),
            contact: f.get("contact"),
            questions: Array.from({ length: service.question_limit }, (_, i) =>
              f.get("q" + i),
            ),
            context: f.get("context"),
            accepted: f.get("accepted") === "on",
            key: currentKey,
            emergency,
          });
          router.push(`/conta/pedidos/${r.data}`);
        } catch (e) {
          setError((e as Error).message);
        } finally {
          setBusy(false);
        }
      }}
    >
      <div className="order-summary">
        <h2>{service.name}</h2>
        <strong>
          {money(
            emergency
              ? Math.round(service.price_cents * 1.5)
              : service.price_cents,
          )}
        </strong>
        <p>
          {service.duration_minutes} minutos reservados · entrega somente por
          áudio e foto.
        </p>
        <PaymentOptions />
        <p>
          Crie o pedido e pague no Mercado Pago. Depois que a Tarotify verificar
          a aprovação, escolha um horário na sua conta.
        </p>
      </div>
      <div className="info-box">
        <label className="checkbox-row">
          <input
            type="checkbox"
            checked={emergency}
            disabled={busy || !service.emergency_enabled}
            onChange={(e) => setEmergency(e.target.checked)}
          />
          <span>
            Atendimento de emergência · acréscimo de 50% (
            {money(Math.round(service.price_cents * 1.5))})
          </span>
        </label>
        <p>
          Confirme a disponibilidade pelo e-mail ou pelas redes sociais antes de
          contratar uma emergência. A administração precisa autorizar a
          modalidade para sua conta. O agendamento continua sendo feito pela
          plataforma após aprovação do pagamento.
        </p>
        {!service.emergency_enabled && (
          <p>Emergência indisponível para contratação neste momento.</p>
        )}
      </div>
      <label>
        Seu nome
        <input
          name="name"
          autoComplete="name"
          minLength={2}
          maxLength={120}
          required
        />
      </label>
      <label>
        E-mail da sua conta
        <input value={email} disabled />
      </label>
      <label>
        Contato para o atendimento
        <input
          name="contact"
          placeholder="Seu e-mail ou perfil nas redes sociais"
          minLength={3}
          maxLength={160}
          required
        />
      </label>
      {Array.from({ length: service.question_limit }, (_, i) => (
        <label key={i}>
          Pergunta {i + 1}
          <textarea name={"q" + i} minLength={1} maxLength={2000} required />
        </label>
      ))}
      <label>
        Contexto adicional (opcional)
        <textarea name="context" maxLength={6000} />
      </label>
      <label className="checkbox-row">
        <input type="checkbox" name="accepted" required />
        <span>
          Li os{" "}
          <Link href="/termos-de-uso" target="_blank">
            termos de uso
          </Link>{" "}
          e a{" "}
          <Link href="/politica-de-privacidade" target="_blank">
            política de privacidade
          </Link>
          . Entendo que o agendamento depende da confirmação verificada do
          pagamento e que a entrega é por áudio e foto.
        </span>
      </label>
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
      {!enabled && (
        <p role="status" className="info-box">
          O Checkout Pro está em configuração. As contratações serão liberadas
          após a ativação do Mercado Pago. Fale por e-mail ou redes sociais.
        </p>
      )}
      <Button disabled={busy || !enabled}>
        {busy ? "Criando seu pedido…" : "Criar pedido para pagamento"}
      </Button>
    </form>
  );
}
