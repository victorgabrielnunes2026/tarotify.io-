import { vi, afterEach, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
vi.mock("server-only", () => ({}));
import { receiptLink, sendAgendaReceipt } from "../../src/lib/agenda-receipt";
const start = "2026-12-18T17:00:00Z",
  phone = "550000000000";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("comprovante com hora de Brasília e sem número inválido", () => {
  expect(receiptLink("invalid", 1, start)).toBeNull();
  expect(decodeURIComponent(receiptLink(phone, 42, start)!)).toContain("14:00");
});
it("aplicativo em modo manual não aciona a Meta", async () => {
  vi.stubEnv("AGENDA_WHATSAPP_ENABLED", "false");
  const send = vi.fn();
  vi.stubGlobal("fetch", send);
  await sendAgendaReceipt({} as SupabaseClient, "id");
  expect(send).not.toHaveBeenCalled();
});
it.each([
  [200, "accepted"],
  [400, "failed"],
  [503, "uncertain"],
])(
  "registrar resposta %i sem enviar dados do cliente",
  async (status, result) => {
    for (const [k, v] of Object.entries({
      ENABLED: "true",
      TOKEN: "mock",
      PHONE_ID: "111",
      TEMPLATE: "teste",
    }))
      vi.stubEnv("AGENDA_WHATSAPP_" + k, v);
    const states: string[] = [];
    const db = {
      from: (t: string) => {
        const q = {
          select: () => q,
          eq: () => q,
          single: async () => ({
            data:
              t === "appointments"
                ? {
                    starts_at: start,
                    orders: { number: 42, name: "Nome privado" },
                  }
                : { phone },
          }),
        };
        return q;
      },
      rpc: async (_: string, v: { p_state: string }) => {
        states.push(v.p_state);
        return { data: true };
      },
    };
    const send = vi.fn(async (_url: string, options: RequestInit) => {
      expect(options.redirect).toBe("error");
      return Response.json({ messages: [{ id: "ok" }] }, { status });
    });
    vi.stubGlobal("fetch", send);
    await sendAgendaReceipt(db as unknown as SupabaseClient, "id");
    expect(states).toEqual(["sending", result]);
    const payload = String(send.mock.calls[0][1].body);
    expect(payload).not.toContain("Nome privado");
    expect(JSON.parse(payload).to).toBe(phone);
    expect(JSON.parse(payload).template.components[0].parameters[0].text).toBe(
      "42",
    );
  },
);
