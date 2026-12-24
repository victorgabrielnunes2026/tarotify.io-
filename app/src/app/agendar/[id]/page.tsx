import { dateKey } from "@/lib/platform";
import { notFound, redirect } from "next/navigation";
import { configured, db } from "@/lib/supabase/server";
import { SetupNotice } from "@/components/setup-notice";
import { BookingCalendar } from "@/components/booking-calendar";
export const metadata = {
  title: "Agendar minha consulta",
  robots: { index: false, follow: false },
};
export default async function Schedule({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  if (!configured()) return <SetupNotice />;
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const client = await db();
  const { data } = await client.auth.getUser();
  if (!data.user) redirect("/conta/pedidos/" + id);
  const { data: order } = await client
    .from("orders")
    .select("status")
    .eq("customer_id", data.user.id)
    .eq("id", id)
    .maybeSingle();
  if (order?.status !== "scheduled") redirect("/conta/pedidos/" + id);
  return (
    <div className="container content-page">
      <span className="eyebrow">SEU MOMENTO, COM TEMPO RESERVADO</span>
      <h1>
        Agende sua <em>consulta.</em>
      </h1>
      <BookingCalendar
        order={id}
        authenticated={Boolean(data.user)}
        today={dateKey(new Date().toISOString())}
      />
    </div>
  );
}
