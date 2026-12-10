import Image from "next/image";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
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
import { site } from "@/lib/site";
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
  const qr =
    o.status === "pending"
      ? await QRCode.toDataURL(o.pix_payload, {
          width: 300,
          margin: 3,
          errorCorrectionLevel: "M",
        })
      : "";
  const whatsapp = process.env.RECEIPT_WHATSAPP?.replace(/\D/g, "");
  const message = `Olá! Comprovante do pedido #${o.number} (${o.id}), ${o.service_name}, ${money(o.amount_cents)}. Nome: ${o.name}.`;
  return (
    <div className="container content-page">
      <span className="eyebrow">PEDIDO #{o.number}</span>
      <h1>{o.service_name}</h1>
      <span className="status-pill">{orderStatus[o.status]}</span>
      <div className="info-box">
        <strong>{money(o.amount_cents)}</strong> · {o.duration_minutes} minutos
        · somente áudio e foto.
        <br />
        Identificador: <code className="break-word">{o.id}</code>
      </div>
      {o.status === "pending" && (
        <section className="platform-form">
          <h2>Pagamento Pix</h2>
          <p>
            Confira no aplicativo do seu banco o valor e o favorecido:{" "}
            <strong>{o.beneficiary}</strong>. Use o QR Code ou o Pix Copia e
            Cola.
          </p>
          <Image
            unoptimized
            src={qr}
            width={300}
            height={300}
            alt={`QR Code Pix do pedido ${o.number}`}
            className="pix-qr"
          />
          <label>
            Pix Copia e Cola
            <textarea readOnly value={o.pix_payload} />
          </label>
          <CopyText text={o.pix_payload} label="Copiar código Pix" />
          <p>
            Após pagar, envie o comprovante identificando seu pedido. Anexe o
            arquivo na conversa ou no e-mail.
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
                href={`mailto:${site.email}?subject=${encodeURIComponent("Comprovante pedido #" + o.number)}&body=${encodeURIComponent(message)}`}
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
      {payment && (
        <div className="info-box">
          Pagamento: {paymentStatus[payment.status]}
          {payment.review_note && <p>{payment.review_note}</p>}
        </div>
      )}
      {o.status === "paid" && (
        <div className="info-box">
          Pagamento confirmado. Você receberá pelo contato informado um link
          individual para agendar. Ele vale por 48 horas e pode ser utilizado
          uma vez. Entre com a mesma conta usada neste pedido.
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
            <a
              className="button button-outline"
              key={f.id}
              href={`/api/files/${f.id}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              {f.kind === "audio" ? "Ouvir áudio" : "Ver foto"} · {f.name}
            </a>
          ))}
        </section>
      )}
      <p className="detail-note">
        Para reagendamento, cancelamento ou suporte, fale pelo e-mail{" "}
        {site.email} ou pelas redes sociais. Reagendamentos seguem os limites
        configurados e dependem de disponibilidade.
      </p>
    </div>
  );
}
