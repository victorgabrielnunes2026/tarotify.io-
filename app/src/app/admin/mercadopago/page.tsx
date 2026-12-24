import { ManageForm } from "@/components/ui/manage-form";
import Link from "next/link";
import { admin } from "@/lib/supabase/server";
import { mercadoPagoReady } from "@/lib/mercadopago";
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
      <h1>Mercado Pago · Checkout Pro</h1>
      <p className="info-box">
        {mercadoPagoReady()
          ? "Credenciais presentes. A homologação real ainda deve ser conferida antes das vendas."
          : "Checkout desativado ou com configuração incompleta. Cadastre os segredos no Cloudflare e conclua a homologação."}
      </p>
      <p>
        Pix, crédito à vista e débito dependem das opções oferecidas pelo
        Mercado Pago. O banco calcula o preço e o adicional de emergência. A
        aprovação verificada inicia o prazo de entrega de 48 horas. Se cancelar
        um pedido pago, faça o reembolso no Mercado Pago e acompanhe a
        conciliação.
      </p>
      <ManageForm
        title="Contratações pelo Checkout Pro"
        op="checkout_enabled"
        fields={[
          {
            name: "p_enabled",
            label: "Aceitar novos pedidos",
            type: "checkbox",
            value: open === true,
          },
        ]}
        description="Ative após configurar o Mercado Pago. Pausar novas vendas preserva a conciliação dos pagamentos anteriores."
      />
      <Link href="/admin/pix#emergencias">
        Autorizar emergência para um cliente
      </Link>
      <MercadoPagoReconcile />
      <h2>Conciliações recentes</h2>
      {error ? (
        <p role="alert">Não foi possível carregar. Confira a migration 008.</p>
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
      <h2>Checkouts que precisam de conferência</h2>
      <p>
        Uma falha de rede ao criar o checkout deixa o pedido em conferência para
        evitar duplicação. Consulte o procedimento de recuperação no guia
        MERCADO-PAGO.md.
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
    </>
  );
}
