import Link from "next/link";
import { session } from "@/lib/supabase/server";
import { localDate } from "@/lib/platform";
import { ManageForm, ManageButton } from "@/components/ui/manage-form";
export async function CustomerOverview() {
  const { client, user } = await session();
  const [profile, notices, appointments] = await Promise.all([
    client.from("customers").select("name,contact").eq("id", user.id).single(),
    client
      .from("notifications")
      .select("*")
      .eq("customer_id", user.id)
      .order("created_at", { ascending: false })
      .limit(30),
    client
      .from("appointments")
      .select("id,order_id,starts_at,orders(service_name)")
      .eq("customer_id", user.id)
      .eq("status", "scheduled")
      .gte("starts_at", new Date().toISOString())
      .order("starts_at")
      .limit(10),
  ]);
  if (profile.error || notices.error || appointments.error)
    throw new Error("Não foi possível carregar sua conta.");
  return (
    <>
      <section className="platform-form">
        <h2>Entrega das leituras</h2>
        <p>
          Em até 48 horas após a confirmação do pagamento, abra o pedido abaixo
          para ver a foto e ouvir o áudio.
        </p>
        {appointments.data.length > 0 && <h3>Consultas já marcadas</h3>}
        {appointments.data.map((a) => (
          <Link
            className="order-row"
            key={a.id}
            href={`/conta/pedidos/${a.order_id}`}
          >
            <strong>{localDate(a.starts_at)}</strong>
            <span>
              {(a.orders as unknown as { service_name: string })?.service_name}
            </span>
          </Link>
        ))}
      </section>
      <details className="admin-disclosure">
        <summary>
          Notificações · {notices.data.filter((n) => !n.read_at).length} não
          lidas entre as 30 recentes
        </summary>
        {!notices.data.length && <p>Nenhuma notificação.</p>}
        {notices.data.map((n) => (
          <div className="history-item" key={n.id}>
            <p>
              {n.event === "order_created"
                ? "Pedido criado. O prazo de entrega de até 48 horas começa com a confirmação do pagamento."
                : n.message}
            </p>
            <small>{localDate(n.created_at)}</small>
            <div className="detail-actions">
              {n.order_id && (
                <Link
                  className="text-link"
                  href={`/conta/pedidos/${n.order_id}`}
                >
                  Ver pedido
                </Link>
              )}
              {!n.read_at && (
                <ManageButton body={{ op: "read_notification", p_id: n.id }}>
                  Marcar como lida
                </ManageButton>
              )}
            </div>
          </div>
        ))}
      </details>
      <details className="admin-disclosure">
        <summary>Meus dados pessoais</summary>
        <ManageForm
          title="Editar perfil"
          op="profile"
          description="Pedidos anteriores preservam os dados informados na contratação. Para alterar o e-mail de acesso, solicite suporte."
          fields={[
            {
              name: "p_name",
              label: "Nome",
              value: profile.data.name,
              max: 120,
              required: true,
            },
            {
              name: "p_contact",
              label: "E-mail ou perfil nas redes sociais para atendimento",
              value: profile.data.contact,
              max: 160,
              required: true,
            },
          ]}
        />
      </details>
    </>
  );
}
