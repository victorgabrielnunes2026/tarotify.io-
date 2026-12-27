import { ManageForm } from "@/components/ui/manage-form";
import Link from "next/link";
import { admin } from "@/lib/supabase/server";

import { localDate } from "@/lib/platform";
import { MercadoPagoReconcile } from "@/components/admin/mercadopago-reconcile";
export default async function MercadoPagoAdmin() {
  const { client } = await admin();
  const { data: open } = await client.rpc("checkout_open");
  const now = new Date().getTime();
  const [{ data: events, error }, { data: checkouts }] = await Promise.all([
    client
      .from("mp_payment_events")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    client
      .from("mp_checkouts")
      .select(
        "order_id,created_at,preference_id,expires_at,orders!inner(status)",
      )
      .eq("orders.status", "pending")
      .order("created_at", { ascending: false })
      .limit(100),
  ]);
  return (
    <>
      <h1>Vendas pelo WhatsApp</h1>
      <p className="info-box">
        Os pedidos ficam pendentes até você conferir o valor no banco. Abra{" "}
        <Link href="/admin/pedidos?status=pending">Pedidos pendentes</Link> para
        aprovar ou recusar o pagamento. A confirmação inicia o prazo de 48 horas
        para entrega.
      </p>
      <Link className="text-link" href="/admin/comercial">
        Configurar o WhatsApp da Tarotify
      </Link>
      <ManageForm
        title="Novas contratações"
        op="checkout_enabled"
        fields={[
          {
            name: "p_enabled",
            label: "Aceitar novos pedidos",
            type: "checkbox",
            value: open === true,
          },
        ]}
        description="Pausar novas vendas mantém o acesso aos pedidos existentes."
      />
      <Link href="/admin/pix#emergencias">
        Autorizar emergência para um cliente
      </Link>
      <details className="admin-disclosure">
        <summary>Histórico do Mercado Pago · pedidos antigos</summary>
        <MercadoPagoReconcile />
        <h2>Conciliações recentes</h2>
        {error ? (
          <p role="alert">
            Não foi possível carregar. Confira a migration 008.
          </p>
        ) : (
          !events?.length && <p>Nenhuma notificação conciliada.</p>
        )}
        {events?.map((e) => (
          <div className="info-box" key={e.id}>
            <Link href={`/admin/pedidos/${e.order_id}`}>Abrir pedido</Link> ·{" "}
            {e.status} · {localDate(e.created_at)}
            <p>
              Resultado: {e.outcome} · pagamento {e.payment_id}
            </p>
          </div>
        ))}
        <h2>Pedidos anteriores</h2>
        <p>
          Os links antigos não podem ser renovados. Confira se houve recebimento
          antes de orientar o cliente.
        </p>
        {checkouts
          ?.filter((c) => !c.preference_id || Date.parse(c.expires_at) < now)
          .map((c) => (
            <div className="info-box" key={c.order_id}>
              <Link href={`/admin/pedidos/${c.order_id}`}>Abrir pedido</Link> ·{" "}
              {c.preference_id
                ? "Prazo do checkout encerrado"
                : "Criação em conferência"}
            </div>
          ))}
      </details>
    </>
  );
}
