export const dynamic = "force-dynamic";
import Link from "next/link";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { Logout, PrivacyForm } from "@/components/platform-ui";
import { money } from "@/lib/utils";
import { orderStatus, type Order } from "@/lib/platform";
export const metadata = {
  title: "Minhas consultas",
  robots: { index: false, follow: false },
};
export default async function Account() {
  const s = await pageSession();
  if (!s) return <SetupNotice />;
  const [{ data: orders, error }, { data: isAdmin }] = await Promise.all([
    s.client
      .from("orders")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(100),
    s.client.rpc("is_admin"),
  ]);
  if (error) throw new Error("Não foi possível carregar seus pedidos.");
  return (
    <div className="container platform-page">
      <div className="platform-heading">
        <div>
          <span className="eyebrow">ÁREA DO CLIENTE</span>
          <h1>Minhas consultas</h1>
          <p>{s.user.email}</p>
        </div>
        <Logout />
      </div>
      {isAdmin && (
        <Link className="text-link" href="/admin">
          Abrir administração
        </Link>
      )}
      <div className="order-list">
        {(orders as Order[]).map((o) => (
          <Link
            className="order-row"
            key={o.id}
            href={`/conta/pedidos/${o.id}`}
          >
            <div>
              <small>Pedido #{o.number}</small>
              <h2>{o.service_name}</h2>
              <span className="status-pill">{orderStatus[o.status]}</span>
            </div>
            <strong>{money(o.amount_cents)}</strong>
          </Link>
        ))}
        {!orders.length && (
          <div className="info-box">
            Você ainda não tem pedidos.{" "}
            <Link href="/consultas">Conheça as consultas.</Link>
          </div>
        )}
      </div>
      <p className="detail-note">
        Mostrando os 100 pedidos mais recentes. Para solicitar o histórico
        completo, use o formulário abaixo.
      </p>
      <PrivacyForm />
    </div>
  );
}
