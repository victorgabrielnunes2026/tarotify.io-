// A rota anterior não deve criar nem devolver preferências, mesmo para sessões antigas.
export function POST() {
  return Response.json(
    { error: "Este checkout foi encerrado. Confira o pedido na sua conta." },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}
