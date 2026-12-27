import { admin } from "@/lib/supabase/server";
import type { Order } from "@/lib/platform";
import { ManageForm } from "@/components/ui/manage-form";
export async function OrderManagement({ order }: { order: Order }) {
  const { client } = await admin();
  const { data, error } = await client
    .from("order_admin_notes")
    .select("body")
    .eq("order_id", order.id)
    .maybeSingle();
  if (error) throw new Error("Erro ao carregar observações.");
  return (
    <>
      <ManageForm
        title="Observações administrativas"
        description="Visíveis apenas para administradores autorizados."
        op="note"
        fixed={{ p_order: order.id }}
        fields={[
          {
            name: "p_body",
            label: "Observações",
            type: "textarea",
            value: data?.body || "",
            max: 5000,
          },
        ]}
      />
      {order.payment_provider !== "mercadopago" && (
        <details className="admin-disclosure">
          <summary>Registrar reembolso realizado no banco</summary>
          <ManageForm
            title="Reembolso"
            op="refund"
            description="Primeiro faça a devolução no banco. Este formulário registra uma transferência já realizada e não movimenta dinheiro. O reembolso integral cancela o pedido ainda não concluído."
            fixed={{ p_order: order.id }}
            confirm="Você conferiu a devolução efetiva no banco? Registrar este reembolso?"
            fields={[
              {
                name: "p_amount",
                label: "Valor devolvido em reais",
                type: "money",
                min: 0.01,
                max: order.amount_cents / 100,
                required: true,
              },
              {
                name: "p_reference",
                label: "Identificador da devolução no banco",
                required: true,
                max: 150,
              },
              {
                name: "p_reason",
                label: "Motivo",
                type: "textarea",
                required: true,
                max: 2000,
              },
            ]}
          />
        </details>
      )}
    </>
  );
}
