import { it, expect } from "vitest";
import { financialParts } from "../../src/lib/financial/excel";
import { type Sale } from "../../src/lib/financial/types";
import { financialDetails } from "../../src/lib/mercadopago-validation";
const q = {
  from: "2026-12-01",
  to: "2027-01-15",
  service: "",
  method: "",
  status: "",
};
const paid: Sale = {
  id: "1",
  basket: "1",
  service: "Uma pergunta",
  created: "2026-12-10",
  paid: "2026-12-11",
  method: "pix",
  state: "paid",
  due: 700,
  received: 700,
  fee: 35,
  refund: 0,
};
const panel = "xl/worksheets/sheet1.xml",
  sales = "xl/worksheets/sheet2.xml";
it("sem vendas mantém abas, fórmulas, gráfico e nenhum exemplo", () => {
  const f = financialParts([], q);
  expect(Object.keys(f)).toHaveLength(15);
  expect(Object.values(f).join("")).not.toMatch(
    /EX-00|DESP-00|fictício|demonstrativo|#REF!|#DIV\/0!/i,
  );
  expect(f[panel]).toContain("Sem despesas importadas");
  expect(f[panel]).toContain("Sem registros");
  expect(f[sales]).toContain('sqref="G7:G7"');
  expect(f["xl/drawings/charts/chart1.xml"]).toContain("$F$15:$F$16");
});
it("rateio de compra, estorno, ticket, vários anos e segurança de texto", () => {
  const f = financialParts(
    [
      paid,
      {
        ...paid,
        id: "2",
        state: "partial",
        service: "=1+1 & <tag>",
        refund: 150,
      },
    ],
    q,
  );
  expect(f[panel]).toMatch(
    /r="B11"[^>]*><x:f>SUM\(Vendas!\$N\$7:\$N\$8\)<\/x:f><x:v>1<\/x:v>/,
  );
  expect(f[panel]).toMatch(/r="D11"[^>]*><x:f>[^<]+<\/x:f><x:v>14<\/x:v>/);
  expect(f[panel]).toContain("<x:v>11.8</x:v>");
  expect(f[sales]).toContain("=1+1 &amp; &lt;tag&gt;");
  expect(f[sales]).not.toContain("<x:f>=1+1");
  expect(f[panel]).toContain("Jan/2027");
  expect(() => financialParts([paid, paid], q)).toThrow(/repetido/);
});
it("mais de 200 leituras têm fórmula e validação até a última linha", () => {
  const f = financialParts(
    Array.from({ length: 225 }, (_, i) => ({
      ...paid,
      id: String(i),
      basket: String(i),
    })),
    q,
  );
  expect(f[sales]).toContain('r="L231"');
  expect(f[sales]).toContain('sqref="F7:F231"');
  expect(f[panel]).toContain("$I$231");
  expect(f[sales]).not.toContain('r="L232"');
});
it("taxa não informada impede mostrar um líquido definitivo", () => {
  const f = financialParts([{ ...paid, fee: null }], q);
  expect(f[panel]).toContain("Taxas incompletas");
  expect(f[panel]).toMatch(/r="D8"[^>]*><x:f>F17<\/x:f><x:v>n.d./);
});
it("método real e taxas do vendedor descontam devoluções informadas", () => {
  expect(
    financialDetails({ payment_method_id: "pix", fee_details: [] }),
  ).toMatchObject({ fee: 0, method: "pix" });
  expect(
    financialDetails({
      payment_type_id: "debit_card",
      fee_details: [
        { fee_payer: "payer", amount: 5 },
        { fee_payer: "collector", amount: 1.43 },
      ],
    }),
  ).toMatchObject({ fee: 143, method: "debit" });
  expect(
    financialDetails({
      payment_type_id: "credit_card",
      charges_details: [
        {
          type: "fee",
          accounts: { from: "collector" },
          amounts: { original: 2.5, refunded: 1.1 },
        },
      ],
    }),
  ).toMatchObject({ fee: 140, method: "credit" });
  expect(financialDetails({}).fee).toBeNull();
});
