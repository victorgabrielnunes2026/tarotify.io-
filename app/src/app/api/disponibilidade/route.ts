import { z } from "zod";
import { readJson } from "@/lib/request-body";
import { checkOrigin } from "@/lib/security";

import { session } from "@/lib/supabase/server";

const week = z.number().int().min(0).max(25);
const query = z.strictObject({ order: z.uuid(), week });
const headers = { "Cache-Control": "private, no-store" };
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const input = query.parse(await readJson(request, 1024));
    const client = (await session()).client;
    const { data, error } = await client.rpc("preview_slots", {
      p_service: null,
      p_order: input.order,
      p_week: input.week,
      p_emergency: false,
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
