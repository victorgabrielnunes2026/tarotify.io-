import { notFound } from "next/navigation";
import { getService } from "@/lib/data";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { CheckoutForm } from "@/components/checkout-form";
export const metadata = {
  title: "Contratar consulta",
  robots: { index: false, follow: false },
};
export default async function Checkout({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const s = await pageSession();
  if (!s) return <SetupNotice />;
  const { slug } = await params;
  const service = await getService(slug);
  if (!service) notFound();
  return (
    <div className="container content-page">
      <span className="eyebrow">SUA CONSULTA COMEÇA AQUI</span>
      <h1>
        Um novo <em>olhar.</em>
      </h1>
      <CheckoutForm service={service} email={s.user.email || ""} />
    </div>
  );
}
