export type MailJob = {
  id: string;
  claim_id: string;
  email: string;
  order_id: string;
  event: string;
};
export type Delivery = "sent" | "failed" | "uncertain";
export interface MailProvider {
  send(job: MailJob): Promise<Delivery>;
}
const subjects: Record<string, string> = {
  order_created: "Pedido criado",
  receipt_received: "Comprovante recebido",
  order_paid: "Pagamento aprovado",
  payment_rejected: "Revisão do pagamento",
  order_scheduled: "Agendamento confirmado",
  appointment_rescheduled: "Atendimento remarcado",
  order_cancelled: "Atendimento cancelado",
  appointment_reminder: "Lembrete de atendimento",
  order_completed: "Consulta concluída",
  refund_recorded: "Reembolso registrado",
};
export function mailContent(job: MailJob) {
  if (!subjects[job.event]) throw new Error("Evento de e-mail não suportado.");
  const delivery =
    job.event === "order_paid" || job.event === "order_created"
      ? "A foto e o áudio ficam disponíveis na sua conta em até 48 horas após a confirmação do pagamento."
      : "Consultas somente por foto e áudio.";
  const url = `https://tarotify.site/conta/pedidos/${job.order_id}`;
  return {
    subject: `Tarotify — ${subjects[job.event]}`,
    text: `${subjects[job.event]}. Entre na sua conta para conferir os detalhes: ${url}\n${delivery} Não responda com dados sensíveis.`,
    html: `<main style="background:#190D2D;color:#F4E5D3;padding:32px;font-family:Georgia,serif"><h1 style="color:#C6A36C">Tarotify</h1><h2>${subjects[job.event]}</h2><p>Entre na sua conta para conferir os detalhes do pedido e as orientações atualizadas.</p><p><a style="color:#C6A36C" href="${url}">Acessar minha consulta</a></p><p>${delivery}</p></main>`,
  };
}
/** Generic HTTPS adapter. Receiver must durably deduplicate Idempotency-Key.
 * No questions, context, bank references, photos or private notes are transmitted.
 */
export class HttpMailProvider implements MailProvider {
  constructor(
    private endpoint: string,
    private token: string,
  ) {
    const url = new URL(endpoint);
    if (url.protocol !== "https:" || url.username || url.password)
      throw new Error("Configure um endpoint HTTPS confiável.");
  }
  async send(job: MailJob): Promise<Delivery> {
    try {
      const response = await fetch(this.endpoint, {
        method: "POST",
        redirect: "error",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${this.token}`,
          "Idempotency-Key": job.id,
        },
        body: JSON.stringify({ to: job.email, ...mailContent(job) }),
        signal: AbortSignal.timeout(10000),
      });
      // Explicit acceptance contract: 204 accepted. Other responses are ambiguous except rejection statuses.
      await response.body?.cancel();
      if (response.status === 204) return "sent";
      if ([400, 401, 403, 404, 422, 429].includes(response.status))
        return "failed";
      return "uncertain";
    } catch {
      return "uncertain";
    }
  }
}
export function mailConfigured() {
  return (
    process.env.TRANSACTIONAL_EMAIL_ENABLED === "true" &&
    !!process.env.MAIL_HTTP_ENDPOINT &&
    !!process.env.MAIL_HTTP_TOKEN
  );
}
