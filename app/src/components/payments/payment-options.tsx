import { CreditCard, QrCode } from "lucide-react";

export function PaymentOptions() {
  return (
    <div className="payment-options">
      <ul aria-label="Formas de pagamento no Mercado Pago">
        <li>
          <QrCode size={17} aria-hidden="true" />
          Pix
        </li>
        <li>
          <CreditCard size={17} aria-hidden="true" />
          Cartão de crédito à vista
        </li>
        <li>
          <CreditCard size={17} aria-hidden="true" />
          Cartão de débito
        </li>
      </ul>
      <small>
        Escolha no Mercado Pago. As opções, inclusive o débito, dependem do
        cartão e da disponibilidade para sua compra.
      </small>
    </div>
  );
}
