import { getContacts } from "@/lib/data";
export const dynamic = "force-dynamic";
export async function GET() {
  try {
    return Response.json(await getContacts(), {
      headers: { "Cache-Control": "public, max-age=60" },
    });
  } catch {
    return Response.json(
      { error: "Contatos indisponíveis." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
