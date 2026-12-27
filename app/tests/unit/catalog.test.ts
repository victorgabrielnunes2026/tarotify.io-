import { describe, it, expect } from "vitest";
import { catalog } from "../../src/lib/catalog";
describe("Catálogo público", () => {
  it("mantém os sete preços solicitados em centavos", () => {
    expect(catalog.slice(0, 7).map((s) => s.price_cents)).toEqual([
      3490, 1500, 3000, 25000, 7000, 28000, 14000,
    ]);
  });
  it("mantém endereços únicos para todas as consultas", () => {
    expect(new Set(catalog.map((s) => s.slug)).size).toBe(14);
  });
  it("diferencia perguntas avulsas de consultas especiais", () => {
    expect(
      catalog
        .filter((s) => s.active && s.question_limit > 0)
        .map((s) => s.question_limit),
    ).toEqual([1]);
    expect(catalog.filter((s) => s.question_limit === 0)).toHaveLength(11);
  });
});
