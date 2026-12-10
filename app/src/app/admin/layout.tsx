export const dynamic = "force-dynamic";
import Link from "next/link";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { Logout } from "@/components/platform-ui";
export const metadata = {
  title: "Administração",
  robots: { index: false, follow: false },
};
export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const s = await pageSession(true);
  if (!s) return <SetupNotice />;
  return (
    <div className="container platform-page">
      <div className="platform-heading">
        <div>
          <span className="eyebrow">TAROTIFY · ADMINISTRAÇÃO</span>
          <p>{s.user.email}</p>
        </div>
        <Logout />
      </div>
      <nav className="admin-nav" aria-label="Administração">
        {[
          ["", "Visão geral"],
          ["pedidos", "Pedidos"],
          ["agenda", "Agenda"],
          ["servicos", "Serviços e Pix"],
          ["clientes", "Clientes"],
          ["privacidade", "Privacidade"],
          ["auditoria", "Histórico"],
        ].map(([path, label]) => (
          <Link key={path} href={"/admin" + (path ? "/" + path : "")}>
            {label}
          </Link>
        ))}
      </nav>
      {children}
    </div>
  );
}
