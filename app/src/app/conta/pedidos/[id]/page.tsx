import { ChangeRequest } from "@/components/customer/request-change";
import { AvailabilityPreview } from "@/components/availability-preview";
import { CartOrders } from "@/components/cart-orders";
import { OrderTimeline } from "@/components/customer/order-timeline";
import { CustomerBooking } from "@/components/customer/booking-button";
import { PaymentFileUpload } from "@/components/payments/file-upload";
import { PaymentHistory } from "@/components/payments/history";
import { PixQR } from "@/components/pix-qr";
import { notFound } from "next/navigation";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { ActionButton, CopyText } from "@/components/platform-ui";
import { Button } from "@/components/ui/button";
import {
  orderStatus,
  paymentStatus,
  localDate,
  type Order,
} from "@/lib/platform";
import { money } from "@/lib/utils";
import { getContacts } from "@/lib/data";
import { MercadoPagoCheckout } from "@/components/payments/mercadopago-checkout";
import { mercadoPagoReady } from "@/lib/mercadopago";
export const metadata = {
  title: "Acompanhar consulta",
  robots: { index: false, follow: false },
};
export default async function OrderPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const s = await pageSession();
  if (!s) return <SetupNotice />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data, error } = await s.client
    .from("orders")
    .select("*")
    .eq("id", id)
    .eq("customer_id", s.user.id)
    .single();
  if (error || !data) notFound();
  const o = data as Order;
  const [{ data: payment }, { data: appointments }, { data: files }] =
    await Promise.all([
      s.client.from("payments").select("*").eq("order_id", id).single(),
      s.client
        .from("appointments")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      s.client.from("consultation_files").select("*").eq("order_id", id),
    ]);
  const contacts = await getContacts();
  const whatsapp =
    contacts.whatsapp || process.env.RECEIPT_WHATSAPP?.replace(/\D/g, "");
  const message = `Olá! Comprovante do pedido #${o.number} (${o.id}), ${o.service_name}, ${money(o.amount_cents)}. Nome: ${o.name}.`;
  return (
    <div className="container content-page">
      <span className="eyebrow">PEDIDO #{o.number}</span>
      <h1>{o.service_name}</h1>
      <span className="status-pill">{orderStatus[o.status]}</span>
      <OrderTimeline
        order={o}
        payment={payment?.status}
        startsAt={
          appointments?.find((a) => a.status === "scheduled")?.starts_at
        }
        now={new Date().getTime()}
      />
      <div className="info-box">
        <strong>{money(o.amount_cents)}</strong> · {o.duration_minutes} minutos
        · somente áudio e foto.
        <br />
        Identificador: <code className="break-word">{o.id}</code>
      </div>
      {o.is_emergency && (
        <p className="info-box">
          Emergência: valor normal {money(o.base_amount_cents || 0)} + 50%.
        </p>
      )}
      {o.requested_start && ["pending", "paid"].includes(o.status) && (
        <section className="platform-form">
          <h2>Horário solicitado</h2>
          <strong>{localDate(o.requested_start)} · Brasília</strong>
          <p>
            {o.status === "pending"
              ? "Depois do pagamento, a Tarotify vai analisar sua solicitação."
              : "Pagamento aprovado. Aguarde a confirmação da Tarotify."}{" "}
            A vaga só está reservada quando aparecer “Consulta agendada”. Você
            pode alterar a solicitação sem pagar de novo.
          </p>
          <ChangeRequest order={id} name={o.service_name} />
        </section>
      )}
      {!o.requested_start && !o.cart_id && o.status === "pending" && (
        <AvailabilityPreview order={id} name={o.service_name} />
      )}
      {o.cart_id && <CartOrders order={o} client={s.client} />}
      {!o.cart_id &&
        o.status === "pending" &&
        o.payment_provider === "mercadopago" && (
          <MercadoPagoCheckout orderId={id} enabled={mercadoPagoReady()} />
        )}
      {o.status === "pending" && o.payment_provider !== "mercadopago" && (
        <section className="platform-form">
          <h2>Pagamento Pix</h2>
          <p>
            Confira no aplicativo do seu banco o valor e o favorecido:{" "}
            <strong>{o.beneficiary}</strong>. Use o QR Code ou o Pix Copia e
            Cola.
          </p>
          {o.payment_note && <p className="preserve-lines">{o.payment_note}</p>}
          <PixQR payload={o.pix_payload} number={Number(o.number)} />
          {o.qr_path && (
            <a
              className="text-link"
              href={`/api/payment-files?kind=order-qr&id=${o.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Abrir imagem do QR Code fornecida pela Tarotify
            </a>
          )}
          <label>
            Pix Copia e Cola
            <textarea readOnly value={o.pix_payload} />
          </label>
          <CopyText text={o.pix_payload} label="Copiar código Pix" />
          <p>
            Após pagar, envie o comprovante identificando seu pedido. Anexe o
            arquivo pelo formulário abaixo, ou use um dos contatos disponíveis.
          </p>
          <div className="detail-actions">
            {whatsapp && (
              <Button asChild>
                <a
                  href={`https://wa.me/${whatsapp}?text=${encodeURIComponent(message)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Enviar comprovante pelo WhatsApp
                </a>
              </Button>
            )}
            <Button asChild variant="outline">
              <a
                href={`mailto:${contacts.contact_email}?subject=${encodeURIComponent("Comprovante pedido #" + o.number)}&body=${encodeURIComponent(message)}`}
              >
                Enviar comprovante por e-mail
              </a>
            </Button>
            <ActionButton body={{ action: "receipt", order: id }}>
              Já enviei o comprovante
            </ActionButton>
          </div>
          <p className="info-box">
            O envio do comprovante não aprova o pagamento. O pedido permanece
            pendente até a conferência do Pix no banco pela administração.
          </p>
          {o.receipt_notified_at && (
            <p>Envio informado em {localDate(o.receipt_notified_at)}.</p>
          )}
        </section>
      )}
      {o.status === "pending" && o.payment_provider !== "mercadopago" && (
        <PaymentFileUpload kind="receipt" id={id} />
      )}
      {o.payment_provider !== "mercadopago" && <PaymentHistory orderId={id} />}
      {payment && (
        <div className="info-box">
          Pagamento: {paymentStatus[payment.status]}
          {payment.review_note && <p>{payment.review_note}</p>}
        </div>
      )}
      {((o.status === "paid" && !o.requested_start) ||
        o.status === "scheduled") && (
        <div className="platform-form">
          <h2>
            {o.status === "paid" ? "Escolha seu horário" : "Remarcar consulta"}
          </h2>
          <p>
            Agende aqui na plataforma. Cada acesso gera um link seguro,
            vinculado à sua conta, válido por 48 horas e de uso único. A
            remarcação segue as regras de antecedência e limite de alterações.
          </p>
          <CustomerBooking orderId={id} reschedule={o.status === "scheduled"} />
        </div>
      )}
      {appointments?.map((a) => (
        <div className="order-row" key={a.id}>
          <div>
            <h3>{localDate(a.starts_at)}</h3>
            <p>Até {localDate(a.ends_at)} · America/Sao_Paulo</p>
            <small>
              {a.status === "scheduled"
                ? "Horário confirmado"
                : a.status === "rescheduled"
                  ? "Reagendado"
                  : a.status === "completed"
                    ? "Concluído"
                    : "Cancelado"}
            </small>
          </div>
        </div>
      ))}
      {o.status === "completed" && (
        <section className="platform-form">
          <h2>Sua leitura está pronta</h2>
          <p>
            Áudios e fotos disponíveis apenas para você. Os links de acesso são
            temporários.
          </p>
          {files?.map((f) => (
            <div key={f.id}>
              {f.kind === "audio" && (
                <audio
                  controls
                  preload="none"
                  src={`/api/files/${f.id}`}
                  aria-label={`Áudio da consulta: ${f.name}`}
                />
              )}
              <a
                className="button button-outline"
                href={`/api/files/${f.id}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                {f.kind === "audio" ? "Abrir áudio" : "Ver foto"} · {f.name}
              </a>
            </div>
          ))}
        </section>
      )}
      <p className="detail-note">
        Para reagendamento, cancelamento ou suporte, fale pelo e-mail{" "}
        {contacts.contact_email} ou pelas redes sociais. Reagendamentos seguem
        os limites configurados e dependem de disponibilidade.
      </p>
    </div>
  );
}
