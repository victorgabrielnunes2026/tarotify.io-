import { admin } from "@/lib/supabase/server";
import { checkOrigin } from "@/lib/security";
import { readJson } from "@/lib/request-body";
import { HttpMailProvider, mailConfigured, type MailJob } from "@/lib/mail";
export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { client } = await admin();
    const body = (await readJson(request, 1000)) as { action?: string };
    if (body.action !== "dispatch" || !mailConfigured())
      return Response.json(
        { error: "Envio externo desativado ou não configurado." },
        { status: 400 },
      );
    const provider = new HttpMailProvider(
      process.env.MAIL_HTTP_ENDPOINT!,
      process.env.MAIL_HTTP_TOKEN!,
    );
    const reminders = await client.rpc("enqueue_reminders");
    if (reminders.error) throw new Error();
    const { data, error } = await client.rpc("claim_mail");
    if (error) throw new Error();
    const counts = { sent: 0, failed: 0, uncertain: 0 };
    for (const job of data as MailJob[]) {
      const result = await provider.send(job);
      const saved = await client.rpc("finish_mail", {
        p_id: job.id,
        p_claim: job.claim_id,
        p_status: result,
      });
      if (saved.error) {
        counts.uncertain++;
        continue;
      }
      counts[result]++;
    }
    return Response.json(
      { ok: true, ...counts },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Não foi possível processar o lote. Consulte o diagnóstico; não repita envios incertos.",
      },
      { status: 400 },
    );
  }
}
