export const methods = {
  whatsapp: "WhatsApp",
  pix: "Pix",
  credit: "Crédito",
  debit: "Débito",
  boleto: "Boleto",
  other: "Outro",
  unknown: "Não informado",
};
export const states = {
  paid: "Pago",
  partial: "Parcialmente estornado",
  refunded: "Estornado",
  pending: "Pendente",
  cancelled: "Cancelado",
  rejected: "Recusado",
  dispute: "Em disputa",
};
export type Sale = {
  id: string;
  basket: string;
  service: string;
  created: string;
  paid: string | null;
  method: keyof typeof methods;
  state: keyof typeof states;
  due: number;
  received: number;
  fee: number | null;
  refund: number;
};
export type Filters = {
  from: string;
  to: string;
  service: string;
  method: string;
  status: string;
};
