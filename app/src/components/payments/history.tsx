import { session } from "@/lib/supabase/server";
import { localDate, paymentStatus } from "@/lib/platform";
import { money } from "@/lib/utils";
export async function PaymentHistory({
  orderId,
  administrative = false,
}: {
  orderId: string;
  administrative?: boolean;
}) {
  const { client } = await session();
  const [receipts, events, refunds] = await Promise.all([
    client
      .from("payment_receipts")
      .select("id,name,created_at")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("payment_events")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("refunds")
      .select("*")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  if (receipts.error || events.error || refunds.error)
    throw new Error("Não foi possível carregar o histórico de pagamento.");
  return (
    <section className="platform-form">
      <h2>Comprovantes e histórico</h2>
      {!receipts.data.length && (
        <p>Nenhum comprovante anexado na plataforma.</p>
      )}
      {receipts.data.map((r) => (
        <p key={r.id}>
          <a
            className="text-link"
            href={`/api/payment-files?kind=receipt&id=${r.id}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {r.name}
          </a>{" "}
          · {localDate(r.created_at)}
        </p>
      ))}
      {events.data.map((e) => (
        <div className="history-item" key={e.id}>
          <strong>{paymentStatus[e.status] || e.status}</strong> ·{" "}
          {localDate(e.created_at)}
          {e.review_note && <p>{e.review_note}</p>}
          {administrative && (
            <small>
              Responsável: {e.actor_id || "Sistema"}
              {e.bank_reference && ` · Referência: ${e.bank_reference}`}
            </small>
          )}
        </div>
      ))}
      {refunds.data.map((r) => (
        <div className="info-box" key={r.id}>
          Reembolso registrado: {money(r.amount_cents)} ·{" "}
          {localDate(r.created_at)}
          <p>{r.reason}</p>
          <small>Referência: {r.bank_reference}</small>
        </div>
      ))}
    </section>
  );
}
