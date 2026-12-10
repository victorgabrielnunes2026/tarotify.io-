import { admin } from "@/lib/supabase/server";
import { csvCell } from "@/lib/security";
export async function GET(request: Request) {
  try {
    const { client } = await admin();
    const q = new URL(request.url).searchParams;
    const from = q.get("from");
    const to = q.get("to");
    if (
      !from ||
      !to ||
      !/^\d{4}-\d{2}-\d{2}$/.test(from) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(to)
    )
      return new Response("Informe um período válido.", { status: 400 });
    const rows: Record<string, unknown>[] = [];
    for (let page = 0; ; page++) {
      const { data, error } = await client
        .from("orders")
        .select(
          "number,service_name,name,email,contact,amount_cents,status,created_at,payments(status,bank_reference,reviewed_at)",
        )
        .gte("created_at", `${from}T00:00:00-03:00`)
        .lte("created_at", `${to}T23:59:59.999-03:00`)
        .order("created_at")
        .order("id")
        .range(page * 500, page * 500 + 499);
      if (error) throw error;
      rows.push(...data);
      if (data.length < 500) break;
    }
    const csv = [
      "pedido,servico,nome,email,contato,valor_centavos,status,criado_em,pagamento",
    ]
      .concat(
        rows.map((r) =>
          [
            r.number,
            r.service_name,
            r.name,
            r.email,
            r.contact,
            r.amount_cents,
            r.status,
            r.created_at,
            JSON.stringify(r.payments),
          ]
            .map(csvCell)
            .join(","),
        ),
      )
      .join("\r\n");
    return new Response("\ufeff" + csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="tarotify-relatorio.csv"',
        "Cache-Control": "private, no-store",
      },
    });
  } catch {
    return new Response("Acesso restrito ou relatório indisponível.", {
      status: 403,
    });
  }
}
