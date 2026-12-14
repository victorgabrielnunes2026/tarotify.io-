export const dynamic = "force-dynamic";
import Link from "next/link";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { Logout, PrivacyForm } from "@/components/platform-ui";
import { CustomerOverview } from "@/components/customer/overview";
import { money } from "@/lib/utils";
import { orderStatus, type Order } from "@/lib/platform";
export const metadata = {
  title: "Minhas consultas",
  robots: { index: false, follow: false },
};
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const q = await searchParams;
  const page = Math.max(0, Math.min(10000, Number(q.page) || 0));
  const s = await pageSession();
  if (!s) return <SetupNotice />;
  const [{ data: orders, error, count }, { data: isAdmin }] = await Promise.all(
    [
      s.client
        .from("orders")
        .select("*", { count: "exact" })
        .eq("customer_id", s.user.id)
        .order("created_at", { ascending: false })
        .range(page * 30, page * 30 + 29),
      s.client.rpc("is_admin"),
    ],
  );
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
      <CustomerOverview />
      <h2>Pedidos e histórico de consultas</h2>
      <div className="order-list">
        {(orders as Order[]).map((o) => (
          <Link
            className="order-row"
            key={o.id}
            href={`/conta/pedidos/${o.id}`}
          >
            <div>
              <small>
                Pedido #{o.number}
                {o.cart_id && " · Compra em carrinho"}
              </small>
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
        {count || 0} pedidos no seu histórico. Exibindo até 30 por página.
      </p>
      <nav className="detail-actions" aria-label="Histórico de pedidos">
        {page > 0 && <Link href={`/conta?page=${page - 1}`}>Anterior</Link>}
        {(count || 0) > (page + 1) * 30 && (
          <Link href={`/conta?page=${page + 1}`}>Próxima</Link>
        )}
      </nav>
      <PrivacyForm />
    </div>
  );
}
