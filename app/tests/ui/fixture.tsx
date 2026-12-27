// Isolated browser fixtures, never imported by the production app.
import { FinancialExport } from "../../src/components/admin/financial-export";
import { createRoot } from "react-dom/client";
import "../../src/app/globals.css";
import "../../src/app/platform.css";
import {
  AdminCalendar,
  type CalendarAppointment,
} from "../../src/components/admin-calendar";
import { WhatsAppPayment } from "../../src/components/payments/whatsapp-payment";
import { OrderTimeline } from "../../src/components/customer/order-timeline";
import { CheckoutForm } from "../../src/components/checkout-form";
import { BookingCalendar } from "../../src/components/booking-calendar";
import { AuthForm } from "../../src/components/auth-form";
import { PaymentFileUpload } from "../../src/components/payments/file-upload";
import { PaymentReview } from "../../src/components/admin-forms";
import { PixQR } from "../../src/components/pix-qr";
import { catalog } from "../../src/lib/catalog";
import type { Order } from "../../src/lib/platform";
const id = "10000000-0000-4000-8000-000000000001";
const order: Order = {
  id,
  number: 1,
  customer_id: id,
  service_id: catalog[3].id,
  service_name: "Consulta completa",
  amount_cents: 8000,
  duration_minutes: 60,
  name: "Cliente de teste",
  email: "teste@example.invalid",
  contact: "teste@example.invalid",
  questions: [],
  context: "",
  pix_payload: "TEST-ONLY-NOT-A-REAL-PAYMENT",
  beneficiary: "TEST ONLY",
  status: "pending",
  created_at: "2026-12-10T12:00:00Z",
  receipt_notified_at: null,
};
const appointments: CalendarAppointment[] = [
  "scheduled",
  "completed",
  "cancelled",
  "rescheduled",
].map((status, i) => ({
  id: `test-${i}`,
  order_id: id,
  customer_id: id,
  starts_at: `2026-12-${15 + i}T12:00:00Z`,
  ends_at: `2026-12-${15 + i}T13:00:00Z`,
  occupied_until: `2026-12-${15 + i}T13:10:00Z`,
  status,
  orders: {
    number: i + 1,
    name: i === 0 ? "Ana Teste" : "Bruno Teste",
    service_name: i === 0 ? "Consulta completa" : "Mandala Mensal",
    duration_minutes: 60,
    amount_cents: 8000,
    payments: { status: "approved" },
    order_admin_notes: { body: "Observação administrativa de teste" },
  },
}));
const view = new URLSearchParams(location.search).get("view");
createRoot(document.getElementById("root")!).render(
  <main className="container platform-page">
    <h1>Tarotify</h1>
    {view === "financial" ? (
      <FinancialExport services={catalog} from="2026-01-01" to="2026-12-31" />
    ) : view === "calendar" ? (
      <AdminCalendar appointments={appointments} />
    ) : view === "checkout" || view === "emergency-request" ? (
      <CheckoutForm
        catalog={catalog}
        service={{ ...catalog[3], emergency_enabled: true }}
        emergencyGrants={view === "checkout" ? [catalog[3].id] : []}
        contactEmail="contato@example.invalid"
        email="teste@example.invalid"
      />
    ) : view === "delivery" ? (
      <OrderTimeline
        order={{ ...order, status: "paid", payment_provider: "whatsapp" }}
        payment="approved"
        now={Date.now()}
      />
    ) : view === "payment" ? (
      <WhatsAppPayment
        phone="550000000000"
        readings={[order, { ...order, number: 2 }]}
      />
    ) : view === "booking" ? (
      <BookingCalendar order={id} authenticated today="2026-12-10" />
    ) : view === "auth" ? (
      <AuthForm />
    ) : view === "review" ? (
      <PaymentReview order={order} />
    ) : (
      <>
        <PixQR payload={order.pix_payload} number={1} />
        <PaymentFileUpload kind="receipt" id={id} />
      </>
    )}
  </main>,
);
