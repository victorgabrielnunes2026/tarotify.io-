import { admin } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
import { readJson } from "@/lib/request-body";
import { reconcilePayment } from "@/lib/mercadopago";
import { z } from "zod";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await admin();
    const { error } = await client.rpc("check_checkout_rate");
    if (error) throw new Error("Aguarde um minuto.");
    const input = z
      .discriminatedUnion("action", [
        z.object({
          action: z.literal("payment"),
          id: z.string().regex(/^\d{1,30}$/),
        }),
      ])
      .parse(await readJson(request, 1024));
    await reconcilePayment(input.id);
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      {
        error:
          "Conciliação não concluída. Confira acesso, configuração, identificador e os dados no Mercado Pago.",
      },
      { status: 400 },
    );
  }
}
