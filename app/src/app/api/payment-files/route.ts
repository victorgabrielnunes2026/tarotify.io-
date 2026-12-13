import { verifyQRResponse } from "@/lib/qr-validation";
import { readJson } from "@/lib/request-body";
import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { session, admin } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
import { readFileHeader } from "@/lib/file-header";
const schema = z.object({
  kind: z.enum(["receipt", "qr"]),
  phase: z.enum(["prepare", "finish"]),
  id: z.uuid(),
  emergency: z.boolean().default(false),
  path: z.string().max(100).optional(),
  name: z.string().max(150).default("Arquivo"),
});
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const input = schema.parse(await readJson(request, 2000));
    const s = await (input.kind === "qr" ? admin() : session());
    const bucket = input.kind === "qr" ? "pix-qr" : "receipts";
    if (input.kind === "receipt") {
      const { data } = await s.client
        .from("orders")
        .select("status,customer_id")
        .eq("id", input.id)
        .single();
      if (!data || data.customer_id !== s.user.id || data.status !== "pending")
        throw new Error("Pedido indisponível para envio.");
    }
    const storage = s.client.storage.from(bucket);
    if (input.phase === "prepare") {
      const path = `${input.id}/${randomUUID()}.bin`;
      const { data, error } = await storage.createSignedUploadUrl(path, {
        upsert: false,
      });
      if (error || !data) throw new Error("Não foi possível preparar o envio.");
      return NextResponse.json(
        { path, signedUrl: data.signedUrl },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const path = input.path || "";
    if (
      !path.startsWith(input.id + "/") ||
      !/^[-a-f0-9]{36}\/[-a-f0-9]{36}\.bin$/.test(path)
    )
      throw new Error("Arquivo inválido.");
    const { data: signed } = await storage.createSignedUrl(path, 60);
    if (!signed) throw new Error("Arquivo não encontrado.");
    const { header, size } = await readFileHeader(
      await fetch(signed.signedUrl, {
        headers: { Range: "bytes=0-63" },
        cache: "no-store",
      }),
    );
    const mime = header.subarray(0, 3).equals(Buffer.from([255, 216, 255]))
      ? "image/jpeg"
      : header
            .subarray(0, 8)
            .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
        ? "image/png"
        : header.toString("ascii", 0, 4) === "RIFF" &&
            header.toString("ascii", 8, 12) === "WEBP"
          ? "image/webp"
          : header.toString("ascii", 0, 5) === "%PDF-"
            ? "application/pdf"
            : "";
    if (
      !mime ||
      (input.kind === "qr" && mime === "application/pdf") ||
      size > (input.kind === "qr" ? 5242880 : 10485760)
    ) {
      await storage.remove([path]);
      throw new Error(
        "Formato ou tamanho inválido. QR: imagem até 5 MB; comprovante: imagem ou PDF até 10 MB.",
      );
    }
    let validatedPayload = "";
    if (input.kind === "qr") {
      const { data: pi, error } = await s.client
        .from("payment_instructions")
        .select("pix_payload,emergency_payload")
        .eq("service_id", input.id)
        .single();
      if (error || !pi)
        throw new Error("Cadastre o Pix antes de enviar a imagem.");
      validatedPayload = input.emergency
        ? pi.emergency_payload
        : pi.pix_payload;
      await verifyQRResponse(
        await fetch(signed.signedUrl, { cache: "no-store" }),
        validatedPayload,
      );
    }
    const saved =
      input.kind === "qr"
        ? await s.client.rpc("set_verified_pix_image", {
            p_payload: validatedPayload,
            p_service: input.id,
            p_path: path,
            p_emergency: input.emergency,
          })
        : await s.client.rpc("submit_payment_receipt", {
            p_order: input.id,
            p_path: path,
            p_name: input.name,
            p_mime: mime,
            p_size: size,
          });
    if (saved.error)
      throw new Error(
        "Arquivo enviado, mas não registrado. Verifique o pedido e tente novamente.",
      );
    return NextResponse.json({ ok: true });
  } catch (e) {
    return NextResponse.json(
      {
        error:
          e instanceof z.ZodError
            ? "Revise o arquivo selecionado."
            : (e as Error).message,
      },
      { status: 400 },
    );
  }
}
export async function GET(request: Request) {
  try {
    const { client } = await session();
    const q = new URL(request.url).searchParams;
    const id = q.get("id");
    if (!z.uuid().safeParse(id).success)
      return new Response("Arquivo inválido.", { status: 400 });
    let path: string | undefined,
      bucket = "receipts";
    if (q.get("kind") === "receipt") {
      const { data } = await client
        .from("payment_receipts")
        .select("path")
        .eq("id", id)
        .single();
      path = data?.path;
    } else if (q.get("kind") === "order-qr") {
      const { data } = await client
        .from("orders")
        .select("qr_path")
        .eq("id", id)
        .single();
      path = data?.qr_path;
      bucket = "pix-qr";
    } else if (q.get("kind") === "qr") {
      await admin();
      const { data } = await client
        .from("payment_instructions")
        .select("qr_path,emergency_qr_path")
        .eq("service_id", id)
        .single();
      path =
        q.get("emergency") === "1" ? data?.emergency_qr_path : data?.qr_path;
      bucket = "pix-qr";
    }
    if (!path) return new Response("Arquivo não encontrado.", { status: 404 });
    const { data, error } = await client.storage
      .from(bucket)
      .createSignedUrl(path, 60, { download: true });
    if (error || !data) throw error;
    if (q.get("kind") === "order-qr") {
      const { data: order } = await client
        .from("orders")
        .select("pix_payload")
        .eq("id", id)
        .single();
      if (!order) throw new Error("Acesso negado.");
      await verifyQRResponse(
        await fetch(data.signedUrl, { cache: "no-store" }),
        order.pix_payload,
      );
    }
    return new Response(null, {
      status: 302,
      headers: {
        Location: data.signedUrl,
        "Cache-Control": "private, no-store",
        "Referrer-Policy": "no-referrer",
      },
    });
  } catch {
    return new Response("Acesso negado.", { status: 403 });
  }
}
