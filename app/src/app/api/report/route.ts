import { NextResponse } from "next/server";
import { admin } from "@/lib/supabase/server";
import { z } from "zod";
const query = z.object({
  from: z.iso.date(),
  to: z.iso.date(),
  after: z.string().regex(/^\d{1,18}$/),
  snapshot: z.iso.datetime().optional(),
});
export async function GET(request: Request) {
  try {
    const { client } = await admin();
    const q = new URL(request.url).searchParams;
    const parsed = query.safeParse({
      from: q.get("from"),
      to: q.get("to"),
      after: q.get("after") || "0",
      snapshot: q.get("snapshot") || undefined,
    });
    if (!parsed.success || parsed.data.from > parsed.data.to)
      return new Response("Informe um período válido.", { status: 400 });
    const { from, to, after } = parsed.data;
    const snapshot = parsed.data.snapshot || new Date().toISOString();
    // A bounded page keeps each request within the Workers subrequest/memory budget.
    // Every batch independently authenticates the administrator.
    const { data, error } = await client
      .from("orders")
      .select(
        "number,service_name,name,email,contact,amount_cents,status,created_at,payments(status,bank_reference,reviewed_at),appointments(starts_at,ends_at,status),refunds(amount_cents,created_at,bank_reference)",
      )
      .gte("created_at", `${from}T00:00:00-03:00`)
      .lte("created_at", `${to}T23:59:59.999-03:00`)
      .lte("created_at", snapshot)
      .gt("number", after)
      .order("number")
      .limit(500);
    if (error) throw error;
    return NextResponse.json(
      {
        rows: data,
        snapshot,
        next_after:
          data.length === 500 ? String(data[data.length - 1].number) : null,
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return new Response("Acesso restrito ou relatório indisponível.", {
      status: 403,
    });
  }
}
