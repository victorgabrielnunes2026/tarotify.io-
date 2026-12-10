import { session } from "@/lib/supabase/server";
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  try {
    const { client } = await session();
    const { id } = await params;
    const { data, error } = await client
      .from("consultation_files")
      .select("path")
      .eq("id", id)
      .single();
    if (error || !data)
      return new Response("Arquivo não encontrado.", { status: 404 });
    const signed = await client.storage
      .from("consultations")
      .createSignedUrl(data.path, 300);
    if (signed.error) throw signed.error;
    return new Response(null, {
      status: 302,
      headers: {
        Location: signed.data.signedUrl,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response("Acesso negado.", { status: 403 });
  }
}
