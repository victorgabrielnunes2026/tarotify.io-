"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { PaymentOptions } from "@/components/payments/payment-options";
import { Button } from "@/components/ui/button";
export function MercadoPagoCheckout({
  orderId,
  enabled,
}: {
  orderId: string;
  enabled: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function open() {
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/payments/mercadopago/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ order: orderId }),
      });
      const data = await res.json();
      if (!res.ok || !data.url)
        throw new Error(data.error || "Não foi possível abrir o pagamento.");
      window.location.assign(data.url);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Tente novamente mais tarde.");
      setBusy(false);
    }
  }
  return (
    <section className="platform-form">
      <h2>Pagamento pelo Mercado Pago</h2>
      <PaymentOptions />
      <details className="credit-help">
        <summary>Como pagar com cartão de crédito?</summary>
        <p>
          Abra o Mercado Pago e escolha cartão de crédito à vista, se
          disponível. Confira o valor e o recebedor antes de confirmar. O botão
          abre o mesmo checkout do pedido, com todas as formas disponíveis.
        </p>
        <Button
          type="button"
          variant="outline"
          disabled={busy || !enabled}
          onClick={open}
        >
          {busy ? "Abrindo checkout…" : "Continuar para escolher crédito"}
        </Button>
      </details>
      <p>
        Informe os dados do cartão somente no Mercado Pago. Acompanhe a
        confirmação do pagamento neste pedido. Você receberá a foto e o áudio em
        até 48 horas após a confirmação.
      </p>
      <p>
        Se você já pagou, aguarde a confirmação e atualize a situação antes de
        tentar pagar novamente. O retorno do checkout não significa que o
        pagamento foi aprovado.
      </p>
      {!enabled && (
        <p role="status">
          O checkout está em configuração. Entre em contato por e-mail ou redes
          sociais.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      <div className="detail-actions">
        <Button onClick={open} disabled={busy || !enabled}>
          {busy ? "Abrindo checkout…" : "Pagar com Mercado Pago"}
        </Button>
        <Button variant="outline" onClick={() => router.refresh()}>
          Atualizar situação
        </Button>
      </div>
    </section>
  );
}
