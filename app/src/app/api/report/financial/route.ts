import { admin } from "@/lib/supabase/server";
import { methods, states } from "@/lib/financial/types";
import { z } from "zod";
const filter = z.strictObject({
  from: z.iso.date(),
  to: z.iso.date(),
  service: z.union([z.uuid(), z.literal("")]),
  method: z.string().refine((k) => !k || Object.hasOwn(methods, k)),
  status: z.string().refine((k) => !k || Object.hasOwn(states, k)),
});
const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
export async function GET(req: Request) {
  let auth;
  try {
    auth = await admin();
  } catch {
    return new Response("Acesso restrito.", { status: 403, headers });
  }
  const q = filter.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (
    !q.success ||
    q.data.from > q.data.to ||
    q.data.from < "1901-01-01" ||
    Date.parse(q.data.to) - Date.parse(q.data.from) > 3660 * 86400000
  )
    return new Response("Informe um intervalo válido de até dez anos.", {
      status: 400,
      headers,
    });
  const { from, to, service, method, status } = q.data;
  const { data, error } = await auth.client.rpc("financial_export", {
    p_from: from,
    p_to: to,
    p_service: service || null,
    p_method: method || null,
    p_status: status || null,
  });
  if (error || !Array.isArray(data))
    return new Response(
      error?.code === "P0001"
        ? "Reduza o período. O limite é de 10.000 leituras por arquivo."
        : "Não foi possível consultar as vendas.",
      { status: 422, headers },
    );
  return Response.json(data, { headers });
}
