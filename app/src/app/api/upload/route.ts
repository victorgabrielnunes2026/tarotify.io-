import { NextResponse } from "next/server";
import { readFileHeader } from "@/lib/file-header";
import { randomUUID } from "node:crypto";
import { admin } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
function identify(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([255, 216, 255])))
    return { mime: "image/jpeg", ext: "jpg", kind: "photo" };
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return { mime: "image/png", ext: "png", kind: "photo" };
  if (
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WEBP"
  )
    return { mime: "image/webp", ext: "webp", kind: "photo" };
  if (
    b.toString("ascii", 0, 4) === "RIFF" &&
    b.toString("ascii", 8, 12) === "WAVE"
  )
    return { mime: "audio/wav", ext: "wav", kind: "audio" };
  if (b.toString("ascii", 0, 4) === "OggS")
    return { mime: "audio/ogg", ext: "ogg", kind: "audio" };
  if (
    b.toString("ascii", 0, 3) === "ID3" ||
    (b[0] === 255 && (b[1] & 224) === 224)
  )
    return { mime: "audio/mpeg", ext: "mp3", kind: "audio" };
  if (
    b.toString("ascii", 4, 8) === "ftyp" &&
    ["M4A "].includes(b.toString("ascii", 8, 12))
  )
    return { mime: "audio/mp4", ext: "m4a", kind: "audio" };
  return null;
}
// Upload bytes go directly to private Storage, avoiding host request-body limits.
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await admin();
    const raw = await request.text();
    if (raw.length > 3000) throw new Error("Solicitação inválida.");
    const input = JSON.parse(raw);
    const order = String(input.order || "");
    if (!/^[a-f0-9-]{36}$/.test(order)) throw new Error("Pedido inválido.");
    const { data: row } = await client
      .from("orders")
      .select("status")
      .eq("id", order)
      .single();
    if (!row || !["paid", "scheduled"].includes(row.status))
      throw new Error("Pedido indisponível para entrega.");
    const storage = client.storage.from("consultations");
    if (input.phase === "prepare") {
      const path = `${order}/${randomUUID()}.bin`;
      const { data, error } = await storage.createSignedUploadUrl(path, {
        upsert: false,
      });
      if (error || !data) throw new Error("Não foi possível preparar o envio.");
      return NextResponse.json(
        { path, signedUrl: data.signedUrl },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const path = String(input.path || "");
    if (
      input.phase !== "finish" ||
      !path.startsWith(order + "/") ||
      !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.bin$/.test(path)
    )
      throw new Error("Arquivo inválido.");
    // Idempotent finalization: never delete a file already registered by a prior request.
    const { data: existing } = await client
      .from("consultation_files")
      .select("id")
      .eq("path", path)
      .maybeSingle();
    if (existing) return NextResponse.json({ ok: true });
    const { data: signed, error } = await storage.createSignedUrl(path, 60);
    if (error || !signed)
      throw new Error("Envio não encontrado. Tente novamente.");
    const response = await fetch(signed.signedUrl, {
      headers: { Range: "bytes=0-63" },
      cache: "no-store",
    });
    const { header, size } = await readFileHeader(response);
    const type = identify(header);
    if (!type) {
      await storage.remove([path]);
      throw new Error("Use JPG, PNG, WebP, MP3, OGG, WAV ou M4A de até 20 MB.");
    }
    const saved = await client.rpc("add_consultation_file", {
      p_order: order,
      p_path: path,
      p_kind: type.kind,
      p_name: String(input.name || "Consulta").slice(0, 150),
      p_mime: type.mime,
      p_size: size,
    });
    if (saved.error && saved.error.code !== "23505")
      throw new Error(
        "Não foi possível registrar o arquivo. Tente finalizar novamente.",
      );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
