import { AvailabilityPreview } from "@/components/availability-preview";
import Link from "next/link";
import type { SupabaseClient } from "@supabase/supabase-js";
import { localDate, orderStatus, type Order } from "@/lib/platform";
import { money } from "@/lib/utils";
import { MercadoPagoCheckout } from "@/components/payments/mercadopago-checkout";
import { mercadoPagoReady } from "@/lib/mercadopago";

export async function CartOrders({
  order,
  client,
  administrative = false,
}: {
  order: Order;
  client: SupabaseClient;
  administrative?: boolean;
}) {
  if (!order.cart_id) return null;
  const { data, error } = await client
    .from("orders")
    .select("id,number,service_name,amount_cents,status,requested_start")
    .eq("cart_id", order.cart_id)
    .eq("customer_id", order.customer_id)
    .order("number");
  if (error || !data || data.length < 2)
    return (
      <p role="alert">
        Não foi possível conferir as leituras. Atualize a página antes de pagar.
      </p>
    );
  const pending = data.every((row) => row.status === "pending");
  return (
    <>
      <section className="info-box cart-links">
        <h2>
          Compra de {data.length} leituras ·{" "}
          {money(data.reduce((sum, row) => sum + row.amount_cents, 0))}
        </h2>
        <p>
          Um pagamento para todos os pedidos. Abra cada leitura para acompanhar
          o agendamento e a entrega.
        </p>
        <ul>
          {data.map((row) => (
            <li key={row.id}>
              <Link
                aria-current={row.id === order.id ? "page" : undefined}
                href={
                  (administrative ? "/admin" : "/conta") + "/pedidos/" + row.id
                }
              >
                Pedido #{row.number} · {row.service_name}
              </Link>{" "}
              · {money(row.amount_cents)} · {orderStatus[row.status]}
              {row.requested_start &&
                ["pending", "paid"].includes(row.status) && (
                  <p>
                    Solicitado · {localDate(row.requested_start)} (Brasília)
                  </p>
                )}
              {pending && !administrative && !row.requested_start && (
                <AvailabilityPreview
                  order={row.id}
                  name={row.service_name + " #" + row.number}
                />
              )}
            </li>
          ))}
        </ul>
        {!pending && order.status === "pending" && (
          <p>
            Compra alterada. Entre em contato com a Tarotify antes de pagar.
          </p>
        )}
      </section>
      {pending && !administrative && (
        <MercadoPagoCheckout
          orderId={order.cart_id}
          enabled={
            mercadoPagoReady() &&
            (await client.rpc("checkout_open")).data === true
          }
        />
      )}
    </>
  );
}
