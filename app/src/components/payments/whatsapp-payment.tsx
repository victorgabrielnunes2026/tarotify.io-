import { MessageCircle } from "lucide-react";
import { money } from "@/lib/utils";
import { Button } from "@/components/ui/button";

type Reading = {
  number: number;
  service_name: string;
  amount_cents: number;
  is_emergency?: boolean;
};
export function WhatsAppPayment({
  phone,
  readings,
  legacy = false,
}: {
  phone: string;
  readings: Reading[];
  legacy?: boolean;
}) {
  if (!/^[0-9]{10,15}$/.test(phone) || !readings.length)
    return (
      <p role="alert">
        O WhatsApp está indisponível. Fale com a Tarotify pela página de contato
        antes de pagar.
      </p>
    );
  const total = money(
    readings.reduce((sum, item) => sum + item.amount_cents, 0),
  );
  // Envie somente a referência comercial. Perguntas e dados pessoais permanecem na plataforma.
  const message = legacy
    ? "Olá, Tarotify! Preciso de ajuda com o pedido anterior #" +
      readings[0].number +
      " antes de pagar."
    : [
        "Olá, Tarotify! Gostaria de combinar o pagamento desta compra.",
        ...readings.map(
          (item) =>
            "#" +
            item.number +
            " · " +
            item.service_name +
            (item.is_emergency ? " (emergência)" : "") +
            " · " +
            money(item.amount_cents),
        ),
        "Total de " + total + ". Pode me enviar as instruções?",
      ].join("\n");
  return (
    <section className="platform-form">
      <h2>{legacy ? "Pedido anterior" : "Pagamento pelo WhatsApp"}</h2>
      {legacy ? (
        <p>
          O checkout deste pedido foi encerrado. Se já pagou, não pague
          novamente. Fale com a Tarotify para conferir a situação.
        </p>
      ) : (
        <>
          <p>
            Total a combinar <strong>{total}</strong>
          </p>
          <p>
            Abra o WhatsApp e envie a mensagem para receber as instruções. Suas
            perguntas e o contexto da leitura ficam na plataforma.
          </p>
        </>
      )}
      <Button asChild>
        <a
          href={
            "https://wa.me/" + phone + "?text=" + encodeURIComponent(message)
          }
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} aria-hidden="true" />
          {legacy
            ? "Consultar pedido pelo WhatsApp"
            : "Combinar pagamento pelo WhatsApp"}
        </a>
      </Button>
      {!legacy && (
        <small>
          O pedido fica pendente até a Tarotify conferir o recebimento no banco.
          Se já pagou, aguarde a confirmação. Nunca envie senhas ou dados de
          cartão.
        </small>
      )}
    </section>
  );
}
