import { expect, it } from "vitest";
import { csvCell } from "../../src/lib/csv";
it("neutraliza fórmulas em relatórios e preserva aspas e separadores", () => {
  expect(csvCell("=SUM(A1:A2)")).toBe('"\'=SUM(A1:A2)"');
  expect(csvCell('Nome "Cliente", Tarot')).toBe('"Nome ""Cliente"", Tarot"');
  expect(csvCell(null)).toBe('""');
});
