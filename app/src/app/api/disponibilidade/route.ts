import { z } from "zod";
import { readJson } from "@/lib/request-body";
import { checkOrigin } from "@/lib/security";
import { publicClient } from "@/lib/data";
import { session } from "@/lib/supabase/server";

const week = z.number().int().min(0).max(25);
const query = z.union([
  z.strictObject({ service: z.uuid(), emergency: z.boolean(), week }),
  z.strictObject({ order: z.uuid(), week }),
]);
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const input = query.parse(await readJson(request, 1024));
    const client = "order" in input ? (await session()).client : publicClient();
    const { data, error } = await client.rpc("preview_slots", {
      p_service: "service" in input ? input.service : null,
      p_order: "order" in input ? input.order : null,
      p_week: input.week,
      p_emergency: "emergency" in input && input.emergency,
    });
    if (error || !data)
      return new Response(null, {
        status: error?.code === "P0001" ? 400 : 503,
        headers,
      });
    return Response.json(data, { headers });
  } catch {
    return new Response(null, { status: 400, headers });
  }
}
