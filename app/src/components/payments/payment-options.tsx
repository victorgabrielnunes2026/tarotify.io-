import { MessageCircle } from "lucide-react";
export function PaymentOptions() {
  return (
    <div className="payment-options">
      <ul aria-label="Formas de pagamento">
        <li>
          <MessageCircle size={17} aria-hidden="true" />
          Pagamento somente pelo WhatsApp
        </li>
      </ul>
      <small>
        Crie o pedido e abra a conversa com a Tarotify para receber as
        instruções de pagamento.
      </small>
    </div>
  );
}
