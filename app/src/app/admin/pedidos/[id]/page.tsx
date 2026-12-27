import { CartOrders } from "@/components/cart-orders";
import { PaymentHistory } from "@/components/payments/history";
import { OrderManagement } from "@/components/admin/order-management";
import { notFound } from "next/navigation";
import { admin } from "@/lib/supabase/server";
import {
  orderStatus,
  deliveryDeadline,
  paymentStatus,
  localDate,
  type Order,
} from "@/lib/platform";
import { money } from "@/lib/utils";
import {
  PaymentReview,
  OrderAdminActions,
  DeliveryEditor,
} from "@/components/admin-forms";
export default async function AdminOrder({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const { client } = await admin();
  const { data, error } = await client
    .from("orders")
    .select("*")
    .eq("id", id)
    .single();
  if (error || !data) notFound();
  const o = data as Order;
  const [{ data: payment }, { data: appointments }, { data: files }] =
    await Promise.all([
      client.from("payments").select("*").eq("order_id", id).single(),
      client
        .from("appointments")
        .select("*")
        .eq("order_id", id)
        .order("created_at", { ascending: false }),
      client.from("consultation_files").select("*").eq("order_id", id),
    ]);
  return (
    <>
      <span className="eyebrow">PEDIDO #{o.number}</span>
      <h1>{o.service_name}</h1>
      {o.cart_id && <CartOrders order={o} client={client} administrative />}
      <div className="info-box">
        <strong>{money(o.amount_cents)}</strong> · {orderStatus[o.status]}
        {!o.requested_start && o.status === "paid" && payment?.reviewed_at && (
          <p>
            <strong>
              Entregar até {deliveryDeadline(payment.reviewed_at)} (Brasília)
            </strong>{" "}
            · Foto e áudio
          </p>
        )}
        <p>Pagamento: {paymentStatus[payment?.status || "pending"]}</p>
        <p>
          {o.name} · {o.email} · {o.contact}
        </p>
        <p>Criado em {localDate(o.created_at)}</p>
        <code className="break-word">{o.id}</code>
      </div>
      <section className="platform-form">
        <h2>Perguntas e contexto privados</h2>
        {o.questions.map((q, i) => (
          <p className="preserve-lines" key={i}>
            <strong>Pergunta {i + 1}: </strong>
            {q}
          </p>
        ))}
        <p className="preserve-lines">
          {o.context || "Nenhum contexto adicional informado."}
        </p>
      </section>
      <PaymentHistory orderId={id} administrative />
      {o.is_emergency && (
        <p className="info-box">
          Emergência: valor normal +50%, total {money(o.amount_cents)}.
        </p>
      )}
      {o.payment_provider === "whatsapp" && (
        <p className="info-box">
          WhatsApp · Conferência manual pelo extrato bancário.
        </p>
      )}
      {o.payment_provider === "mercadopago" && (
        <p className="info-box">
          Mercado Pago · {payment?.provider_status || "Aguardando pagamento"}. A
          aprovação é feita pela conciliação verificada. Devoluções devem ser
          realizadas no Mercado Pago.
        </p>
      )}
      {o.status === "pending" && o.payment_provider !== "mercadopago" && (
        <PaymentReview order={o} />
      )}
      <OrderManagement order={o} />
      <OrderAdminActions order={o} />
      {appointments?.map((a) => (
        <div className="info-box" key={a.id}>
          {localDate(a.starts_at)} até {localDate(a.ends_at)} · {a.status}
        </div>
      ))}
      {["paid", "scheduled"].includes(o.status) && <DeliveryEditor order={o} />}
      <section className="platform-form">
        <h2>Arquivos enviados</h2>
        {!files?.length && <p>Nenhum áudio ou foto enviado.</p>}
        {files?.map((f) => (
          <a
            className="button button-outline"
            key={f.id}
            href={`/api/files/${f.id}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {f.kind} · {f.name}
          </a>
        ))}
      </section>
    </>
  );
}
