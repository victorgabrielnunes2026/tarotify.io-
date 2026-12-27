import layout from "./layout.json";
import { archive } from "./zip";
import { methods, states, type Sale, type Filters } from "./types";

type Value = string | number | null;
type Formula = { expression: string; value: Value };
type Cells = Record<string, Value | Formula>;
const fx = (expression: string, value: Value) => ({ expression, value });
const xml = (t: string) =>
  t
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const part = (key: string) => layout[key as keyof typeof layout] as string;
const serial = (d: string) => Date.parse(d + "T00:00:00Z") / 86400000 + 25569;
const br = (d: string) => d.split("-").reverse().join("/");
const col = (i: number) => String.fromCharCode(65 + i);
function cell(key: string, style: number, item: Value | Formula) {
  const attr = ' r="' + key + '" s="' + style + '"';
  if (item === null || item === "") return "<x:c" + attr + "/>";
  const f = typeof item === "object" ? item : null;
  const value = f ? f.value : item;
  const formula = f ? "<x:f>" + xml(f.expression) + "</x:f>" : "";
  if (typeof value === "number" && !Number.isFinite(value))
    throw Error("Valor inválido no relatório.");
  const str = typeof value === "string";
  if (str && !f)
    return (
      "<x:c" +
      attr +
      ' t="inlineStr"><x:is><x:t xml:space="preserve">' +
      xml(value) +
      "</x:t></x:is></x:c>"
    );
  return (
    "<x:c" +
    attr +
    ' t="' +
    (str ? "str" : "n") +
    '">' +
    formula +
    (value === null ? "" : "<x:v>" + xml(String(value)) + "</x:v>") +
    "</x:c>"
  );
}
function row(i: number, n: number, base: number, values: Cells = {}) {
  let [height, styles] = layout[(i + "-" + base) as keyof typeof layout] as [
    string,
    Array<[number, string]>,
  ];
  if (i === 2 && n >= 7)
    styles = (
      n % 2
        ? [2, 12, 18, 18, 12, 12, 12, 20, 20, 20, 20, 24, 12, 12]
        : [2, 13, 19, 19, 13, 13, 13, 22, 22, 22, 22, 24, 13, 13]
    ).map((x) => [x, ""]);
  if (i === 2 && n === 6)
    styles = [...styles, [10, "Compra"], [10, "Contagem"]];
  if (i === 3 && n === 7) styles = [2, 12, 18, 12, 12, 14].map((x) => [x, ""]);
  if ((i === 2 || i === 3) && n >= 7) height = "17";
  return (
    '<x:row r="' +
    n +
    '" ht="' +
    height +
    '" customHeight="1">' +
    styles
      .map(([style, txt], idx) => {
        const k = col(idx);
        return cell(k + n, style, Object.hasOwn(values, k) ? values[k] : txt);
      })
      .join("") +
    "</x:row>"
  );
}
const NA = "n.d.";
function sum(lines: Sale[], key: "received" | "fee" | "due" | "refund") {
  return lines.reduce((a, r) => a + (r[key] ?? 0), 0) / 100;
}
const incomplete = (lines: Sale[]) =>
  lines.some((x) => x.paid && x.fee === null);
const net = (lines: Sale[]) =>
  incomplete(lines)
    ? NA
    : Math.round(
        100 *
          (sum(lines, "received") - sum(lines, "fee") - sum(lines, "refund")),
      ) / 100;
function sheet(i: number, rows: string) {
  return part("head" + i) + rows + part("tail" + i);
}
function months(from: string, to: string) {
  const result: string[] = [];
  const d = new Date(from.slice(0, 7) + "-01T00:00:00Z");
  while (
    d.toISOString().slice(0, 7) <= to.slice(0, 7) &&
    result.length <= 122
  ) {
    result.push(d.toISOString().slice(0, 7));
    d.setUTCMonth(d.getUTCMonth() + 1);
  }
  return result;
}
function salesSheet(data: Sale[], last: number) {
  const seen = new Set<string>();
  let rows = "";
  for (let i = 1; i <= 6; i++)
    rows += row(
      2,
      i,
      i,
      i === 5
        ? {
            B: "Cada linha representa uma leitura. A coluna Compra identifica as leituras pagas juntas. Valores em reais.",
          }
        : {},
    );
  for (let n = 7; n <= last; n++) {
    const s = data[n - 7];
    const v: Cells = s
      ? {
          B: "#" + s.id,
          C: serial(s.created),
          D: s.paid ? serial(s.paid) : null,
          E: s.service,
          F: methods[s.method],
          G: states[s.state],
          H: s.due / 100,
          I: s.received / 100,
          J: s.fee === null ? null : s.fee / 100,
          K: s.refund / 100,
          M: "#" + s.basket,
        }
      : {};
    v.N = fx(
      "IF(I" +
        n +
        ">0,IF(COUNTIFS(M$7:M" +
        n +
        ",M" +
        n +
        ",I$7:I" +
        n +
        ',">0")=1,1,0),0)',
      s?.paid && !seen.has(s.basket) ? 1 : 0,
    );
    if (s?.paid) seen.add(s.basket);
    v.L = fx(
      "IF(B" +
        n +
        '="","",IF(AND(I' +
        n +
        ">0,NOT(ISNUMBER(J" +
        n +
        '))),"n.d.",ROUND(I' +
        n +
        "-J" +
        n +
        "-K" +
        n +
        ",2)))",
      s ? net([s]) : "",
    );
    rows += row(2, n, 6, v);
  }
  return sheet(2, rows)
    .replace(
      "</x:cols>",
      '<x:col min="13" max="13" width="17" customWidth="1"/><x:col min="14" max="14" width="12" hidden="1" customWidth="1"/></x:cols>',
    )
    .replaceAll('206"', last + '"')
    .replace("Pix,Cartão,Boleto,Outro", Object.values(methods).join(","))
    .replace(
      "Pago,Pendente,Cancelado,Estornado,Parcialmente estornado",
      Object.values(states).join(","),
    )
    .replace('min="7" max="7" width="22"', 'min="7" max="7" width="27"');
}
function expenseSheet() {
  let rows = "";
  for (let n = 1; n <= 7; n++)
    rows += row(
      3,
      n,
      Math.min(n, 6),
      n === 5
        ? {
            B: "Despesas não importadas. A receita líquida não equivale a lucro.",
          }
        : {},
    );
  return sheet(3, rows);
}
function instructions(q: Filters, data: Sale[]) {
  const info = [
    [
      "Período",
      br(q.from) +
        " a " +
        br(q.to) +
        " · Brasília. Recebimentos pela data do pagamento e demais pedidos pela criação.",
    ],
    ["Consulta", q.service || "Todas as consultas"],
    [
      "Pagamento",
      methods[q.method as keyof typeof methods] || "Todos os métodos",
    ],
    ["Status", states[q.status as keyof typeof states] || "Todos os status"],
    [
      "Origem",
      "WhatsApp com conferência manual e histórico do Mercado Pago. Taxas da plataforma por leitura.",
    ],
    [
      "Valores indisponíveis",
      incomplete(data)
        ? "Há taxas sem confirmação. Os totais afetados aparecem como n.d. até nova conciliação."
        : "Despesas não importadas. O saldo não representa lucro definitivo.",
    ],
    [
      "Ticket médio",
      "Total recebido dividido pelas compras distintas com recebimento entre as leituras filtradas.",
    ],
  ];
  let rows = "";
  for (let n = 1; n <= 30; n++) {
    let values: Cells = {};
    if (n === 5)
      values = {
        B:
          "Relatório da Tarotify · " +
          data.length +
          " leituras · Valores em BRL e horários de Brasília.",
      };
    if (n === 13) values = { E: "Canal de pagamento ou método verificado." };
    if (n === 14) values = { E: "Situação do pagamento desta leitura." };
    if (n === 17) values = { E: "Em branco se a taxa não foi informada." };
    if (n === 19) values = { E: "Recebido menos taxas e estornos." };
    if (n === 21) values = { B: "Filtros e critérios do relatório" };
    if (n >= 22 && n <= 28) values = { B: info[n - 22][0], C: info[n - 22][1] };
    rows += row(4, n, n, values);
  }
  return sheet(4, rows);
}
export function financialParts(data: Sale[], q: Filters) {
  if (new Set(data.map((s) => s.id)).size !== data.length)
    throw Error("Pedido repetido. Revise a conciliação.");
  const files: Record<string, string> = {};
  for (const [key, v] of Object.entries(layout))
    if (key.includes("/") || key.startsWith("[")) files[key] = String(v);
  const last = Math.max(7, 6 + data.length),
    periods = months(q.from, q.to);
  if (!periods.length || periods.length > 122) throw Error("Revise o período.");
  const end = 14 + periods.length,
    total = end + 1,
    first = total + 6;
  const paid = data.filter((s) => s.paid),
    pending = data.filter((s) => s.state === "pending");
  const services = Array.from(new Set(data.map((s) => s.service))).sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
  const count = new Set(paid.map((s) => s.basket)).size;
  const rng = (k: string) => "Vendas!$" + k + "$7:$" + k + "$" + last;
  const gross = sum(paid, "received"),
    missing = incomplete(paid);
  const grouped = new Map<string, Sale[]>();
  for (const line of paid) {
    const k = line.paid!.slice(0, 7);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(line);
  }
  const series: number[][] = [[], []],
    labels: string[] = [];
  const overrides: Record<number, Cells> = {
    5: {
      B: "Período",
      D: br(q.from) + " a " + br(q.to),
      F: missing
        ? "Taxas incompletas e despesas ausentes. Lucro indisponível."
        : "Sem despesas importadas. Receita líquida não é lucro.",
    },
    7: { B: "Faturamento bruto", H: "Saldo parcial" },
    8: {
      B: fx("C" + total, gross),
      D: fx("F" + total, net(paid)),
      F: fx("G" + total, NA),
      H: fx("H" + total, NA),
    },
    10: { B: "Compras recebidas", F: "Leituras pendentes" },
    11: {
      B: fx("SUM(" + rng("N") + ")", count),
      D: fx('IF(B11=0,"n.d.",B8/B11)', count ? gross / count : NA),
      F: fx("COUNTIF(" + rng("G") + ',"Pendente")', pending.length),
      H: fx(
        "SUMIF(" + rng("G") + ',"Pendente",' + rng("H") + ")",
        sum(pending, "due"),
      ),
    },
    14: { H: "Saldo parcial" },
  };
  let rows = "";
  for (let n = 1; n <= 14; n++) rows += row(1, n, n, overrides[n]);
  for (const [idx, key] of periods.entries()) {
    const n = idx + 15,
      [year, m] = key.split("-").map(Number),
      label =
        [
          "Jan",
          "Fev",
          "Mar",
          "Abr",
          "Mai",
          "Jun",
          "Jul",
          "Ago",
          "Set",
          "Out",
          "Nov",
          "Dez",
        ][m - 1] +
        "/" +
        year;
    const lines = grouped.get(key) || [];
    const condition =
      rng("D") +
      ',">="&DATE(' +
      year +
      "," +
      m +
      ",1)," +
      rng("D") +
      ',"<"&DATE(' +
      year +
      "," +
      (m + 1) +
      ",1)";
    const add = (k: string) => "SUMIFS(" + rng(k) + "," + condition + ")";
    const monthlyNet = net(lines);
    labels.push(label);
    series[0].push(sum(lines, "received"));
    series[1].push(typeof monthlyNet === "number" ? monthlyNet : NaN);
    rows += row(1, n, 15, {
      B: label,
      C: fx(add("I"), sum(lines, "received")),
      D: fx(
        "IF(COUNTIFS(" +
          condition +
          "," +
          rng("J") +
          ',"",' +
          rng("I") +
          ',">0")>0,"n.d.",' +
          add("J") +
          ")",
        incomplete(lines) ? NA : sum(lines, "fee"),
      ),
      E: fx(add("K"), sum(lines, "refund")),
      F: fx(
        "IF(ISNUMBER(D" +
          n +
          "),ROUND(C" +
          n +
          "-D" +
          n +
          "-E" +
          n +
          ',2),"n.d.")',
        monthlyNet,
      ),
      G: fx(
        'IF(COUNT(Despesas!$F$7)=0,"n.d.",SUMIFS(Despesas!$F$7,Despesas!$C$7,">="&DATE(' +
          year +
          "," +
          m +
          ',1),Despesas!$C$7,"<"&DATE(' +
          year +
          "," +
          (m + 1) +
          ",1)))",
        NA,
      ),
      H: fx(
        "IF(COUNT(F" + n + ":G" + n + ")=2,F" + n + "-G" + n + ',"n.d.")',
        NA,
      ),
    });
  }

  const finish: Cells = { B: "Total do período" };
  [
    gross,
    missing ? NA : sum(paid, "fee"),
    sum(paid, "refund"),
    net(paid),
    NA,
    NA,
  ].forEach((value, i) => {
    const k = col(i + 2),
      r = k + "15:" + k + end;
    finish[k] = fx(
      "IF(COUNT(" + r + ")=ROWS(" + r + "),SUM(" + r + '),"n.d.")',
      value,
    );
  });
  rows += row(1, total, 27, finish);
  for (let i = 28; i <= 32; i++) rows += row(1, total + i - 27, i);
  const list = services.length ? services : ["Sem registros"];
  for (const [idx, name] of list.entries()) {
    const n = first + idx,
      lines = paid.filter((r) => r.service === name);
    const target =
      "SUBSTITUTE(SUBSTITUTE(SUBSTITUTE(B" +
      n +
      ',"~","~~"),"*","~*"),"?","~?")';
    const crit = rng("E") + "," + target;
    const partGross = sum(lines, "received");
    rows += row(1, n, 33, {
      B: name,
      C: fx("COUNTIFS(" + crit + "," + rng("I") + ',">0")', lines.length),
      D: fx("SUMIF(" + crit + "," + rng("I") + ")", partGross),
      E: fx(
        "IF(COUNTIFS(" +
          crit +
          "," +
          rng("L") +
          ',"n.d.")>0,"n.d.",SUMIF(' +
          crit +
          "," +
          rng("L") +
          "))",
        net(lines),
      ),
      F: fx(
        'IF($B$8=0,"n.d.",D' + n + "/$B$8)",
        gross ? partGross / gross : NA,
      ),
    });
  }
  const stop = first + list.length - 1;
  rows += row(1, stop + 1, 45, {
    C: fx("SUM(C" + first + ":C" + stop + ")", paid.length),
    D: fx("SUM(D" + first + ":D" + stop + ")", gross),
    E: fx(
      "IF(COUNTIF(E" +
        first +
        ":E" +
        stop +
        ',"n.d.")>0,"n.d.",SUM(E' +
        first +
        ":E" +
        stop +
        "))",
      net(paid),
    ),
    F: fx('IF($B$8=0,"n.d.",D' + (stop + 1) + "/$B$8)", gross ? 1 : NA),
  });
  rows +=
    row(1, stop + 2, 46) +
    row(1, stop + 3, 47, {
      B: "Taxas e estornos no mês do recebimento. Despesas não importadas. Não é lucro definitivo.",
    });
  const path = "xl/worksheets/sheet";
  files[path + "1.xml"] = sheet(1, rows).replace(
    'min="2" max="2" width="27"',
    'min="2" max="2" width="32"',
  );
  files[path + "2.xml"] = salesSheet(data, last);
  files[path + "3.xml"] = expenseSheet();
  files[path + "4.xml"] = instructions(q, data);
  files["xl/workbook.xml"] = files["xl/workbook.xml"]
    .replace("'Vendas'!$A$1", "'Vendas'!$A$1:$M$" + last)
    .replace("'Despesas'!$A$1", "'Despesas'!$A$1:$F$7")
    .replace('calcMode="autoNoTable"', 'calcMode="auto" fullCalcOnLoad="1"');
  const chart = "xl/drawings/charts/chart1.xml";
  let index = 0;
  const points = (values: (number | string)[]) =>
    '<c:ptCount val="' +
    values.length +
    '"/>' +
    values
      .map((v, i) =>
        Number.isNaN(v)
          ? ""
          : '<c:pt idx="' + i + '"><c:v>' + xml(String(v)) + "</c:v></c:pt>",
      )
      .join("");
  files[chart] = files[chart]
    .replaceAll("$26</c:f>", "$" + end + "</c:f>")
    .replaceAll("$H$", "$F$")
    .replace(
      "Recebimentos e resultado mensal",
      "Recebimentos e receita líquida",
    )
    .replace(">Resultado<", ">Receita líquida<")
    .replace(/<c:ptCount val="0" \/>/g, () => {
      const idx = index++;
      return points(idx % 2 === 0 ? labels : series[(idx - 1) / 2]);
    });
  return files;
}
export function makeReport(data: Sale[], filters: Filters) {
  return archive(financialParts(data, filters));
}
