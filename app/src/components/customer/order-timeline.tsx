import type { Order } from "@/lib/platform";
export function OrderTimeline({
  order,
  payment,
  startsAt,
  now,
}: {
  order: Order;
  payment?: string;
  startsAt?: string;
  now: number;
}) {
  if (order.status === "cancelled" || payment === "refunded")
    return (
      <section className="info-box" aria-label="Situação do pedido">
        <h2>
          {payment === "refunded" ? "Reembolso registrado" : "Pedido cancelado"}
        </h2>
        <p>
          Consulte o histórico abaixo. O cancelamento, sozinho, não confirma uma
          devolução.
        </p>
      </section>
    );
  const scheduled =
    !!order.requested_start || !!startsAt || order.status === "scheduled";
  const stage =
    order.status === "completed"
      ? scheduled
        ? 7
        : 5
      : order.status === "scheduled"
        ? startsAt && Date.parse(startsAt) <= now
          ? 6
          : 5
        : order.status === "paid"
          ? 4
          : order.receipt_notified_at && payment !== "rejected"
            ? 2
            : 1;
  const labels = [
    "Pedido realizado",
    "Aguardando pagamento",
    order.payment_provider === "whatsapp"
      ? "Conferência pela Tarotify"
      : order.payment_provider === "mercadopago"
        ? "Verificação do pagamento"
        : "Comprovante recebido",
    "Pagamento confirmado",
    ...(scheduled
      ? [
          "Confirmação da Tarotify",
          "Atendimento agendado",
          "Horário de atendimento iniciado",
        ]
      : ["Preparação da foto e do áudio"]),
    "Consulta concluída",
  ];
  return (
    <section className="platform-form">
      <h2>Acompanhe sua consulta</h2>
      <ol className="order-timeline">
        {labels.map((label, i) => (
          <li
            key={label}
            aria-current={i === stage ? "step" : undefined}
            className={i <= stage ? "reached" : ""}
          >
            <span>{label}</span>
            <small>
              {i === 2 &&
              order.payment_provider === "manual_pix" &&
              !order.receipt_notified_at &&
              stage > 2
                ? "Envio não registrado na plataforma"
                : i < stage
                  ? "Etapa ultrapassada"
                  : i === stage
                    ? "Etapa atual"
                    : "Próxima etapa"}
            </small>
          </li>
        ))}
      </ol>
      {stage === 6 && (
        <p>
          O horário reservado começou. A conclusão será informada quando a foto
          e o áudio forem liberados.
        </p>
      )}
      {payment === "rejected" && (
        <p role="status">
          Pagamento não identificado. Confira o motivo e as instruções abaixo.
        </p>
      )}
    </section>
  );
}
