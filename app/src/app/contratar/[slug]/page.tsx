import { dateKey } from "@/lib/platform";
import { notFound } from "next/navigation";
import { getService, getServices, getContacts } from "@/lib/data";
import { pageSession } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { CheckoutForm } from "@/components/checkout-form";
import { mercadoPagoReady } from "@/lib/mercadopago";
export const metadata = {
  title: "Contratar consulta",
  robots: { index: false, follow: false },
};
export default async function Checkout({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ horario?: string }>;
}) {
  const { slug } = await params;
  const candidate = (await searchParams).horario;
  const slot =
    typeof candidate === "string" &&
    /^\d{4}-\d\d-\d\d \d\d:\d\d$/.test(candidate)
      ? candidate
      : "";
  const s = await pageSession(
    false,
    "/entrar?" + new URLSearchParams({ consulta: slug, horario: slot }),
  );
  if (!s) return <SetupNotice />;
  const service = await getService(slug);
  if (!service) notFound();
  const [contacts, grants] = await Promise.all([
    getContacts(),
    s.client
      .from("emergency_authorizations")
      .select("service_id")
      .eq("customer_id", s.user.id)
      .is("used_order_id", null)
      .gt("expires_at", new Date().toISOString()),
  ]);
  const offset = Math.floor(
    (Date.parse(slot.slice(0, 10)) -
      Date.parse(dateKey(new Date().toISOString()))) /
      604800000,
  );
  let initialStart = "";
  if (slot && offset >= 0 && offset <= 25) {
    const { data } = await s.client.rpc("preview_slots", {
      p_service: service.id,
      p_order: null,
      p_week: offset,
      p_emergency: false,
    });
    if (data?.slots?.includes(slot)) initialStart = slot;
  }
  const open =
    mercadoPagoReady() && (await s.client.rpc("checkout_open")).data === true;
  return (
    <div className="container content-page">
      <span className="eyebrow">SUA CONSULTA COMEÇA AQUI</span>
      <h1>
        Um novo <em>olhar.</em>
      </h1>
      <CheckoutForm
        key={service.id + slot}
        initialStart={initialStart}
        stale={!!slot && !initialStart}
        service={service}
        catalog={await getServices()}
        email={s.user.email || ""}
        enabled={open}
        emergencyGrants={
          grants.error ? null : (grants.data || []).map((row) => row.service_id)
        }
        contactEmail={contacts.contact_email}
      />
    </div>
  );
}
