import { session } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
import { readJson } from "@/lib/request-body";
import { createCheckout } from "@/lib/mercadopago";
import { z } from "zod";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { order } = z
      .strictObject({ order: z.string().uuid() })
      .parse(await readJson(request, 1024));
    const { client, user } = await session();
    const { error } = await client.rpc("check_checkout_rate");
    if (error) throw new Error("Aguarde um minuto antes de tentar novamente.");
    return Response.json(
      { url: await createCheckout(order, user.id) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Não foi possível abrir o checkout. Confira seu acesso e tente novamente; se persistir, contate a Tarotify.",
      },
      { status: 400 },
    );
  }
}
