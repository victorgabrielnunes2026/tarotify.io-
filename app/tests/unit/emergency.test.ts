import { describe, expect, it } from "vitest";
import { catalog, emergencyPrice } from "../../src/lib/catalog";
import { actionSchema } from "../../src/lib/validation";
describe("Catálogo ampliado e emergência", () => {
  it("preserva os preços das sete novas tiragens", () => {
    expect(catalog.slice(7).map((s) => s.price_cents)).toEqual([
      8500, 4000, 5500, 9800, 13500, 4000, 5500,
    ]);
    expect(catalog.slice(7).every((s) => s.duration_minutes === 30)).toBe(true);
  });
  it("calcula acréscimo de 50% em centavos", () => {
    expect(emergencyPrice(700)).toBe(1050);
    expect(emergencyPrice(7500)).toBe(11250);
    expect(emergencyPrice(3500)).toBe(5250);
  });
  it("IDs do catálogo permanecem UUIDs válidos e únicos", () => {
    expect(new Set(catalog.map((s) => s.id)).size).toBe(14);
    expect(
      catalog.every((s) =>
        /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-8[a-f0-9]{3}-[a-f0-9]{12}$/.test(
          s.id,
        ),
      ),
    ).toBe(true);
  });
  it("entrada do cliente não inclui preço nem status", () => {
    const result = actionSchema.parse({
      action: "order",
      service: catalog[3].id,
      name: "Cliente teste",
      contact: "test@example.invalid",
      questions: [],
      context: "",
      key: "10000000-0000-4000-8000-000000000001",
      accepted: true,
      emergency: true,
      price: 1,
      status: "paid",
    });
    expect(result).not.toHaveProperty("start");
    expect(result).not.toHaveProperty("price");
    expect(result).not.toHaveProperty("status");
  });
});
