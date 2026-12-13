import { verifySignature } from "@/lib/mercadopago-validation";
import { mercadoPagoReady, reconcilePayment } from "@/lib/mercadopago";
export async function POST(request: Request) {
  if (!mercadoPagoReady()) return new Response(null, { status: 503 });
  const id = verifySignature(request, process.env.MERCADOPAGO_WEBHOOK_SECRET!);
  if (!id) return new Response(null, { status: 401 });
  const type = new URL(request.url).searchParams.get("type");
  if (type && type !== "payment") return new Response(null, { status: 200 });
  try {
    // Never use status, amount, or user information supplied by the webhook body.
    // Only acknowledge after the database transaction commits; errors remain retryable.
    await reconcilePayment(id);
    return new Response(null, { status: 200 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
