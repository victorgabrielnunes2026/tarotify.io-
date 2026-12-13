import { afterEach, describe, it, expect, vi } from "vitest";
import QRCode from "qrcode";
import { readJson } from "../../src/lib/request-body";
import { assertQRMatches } from "../../src/lib/qr-validation";
import {
  HttpMailProvider,
  mailContent,
  type MailJob,
} from "../../src/lib/mail";
import {
  recommendation,
  serviceCategory,
} from "../../src/lib/service-presentation";
import { catalog } from "../../src/lib/catalog";
afterEach(() => vi.unstubAllGlobals());
describe("Corpo limitado sem depender de Content-Length", () => {
  it("interrompe stream acima do limite", async () => {
    const stream = new ReadableStream({
      start(c) {
        c.enqueue(new TextEncoder().encode("x".repeat(20)));
        c.close();
      },
    });
    const request = new Request("https://example.invalid", {
      method: "POST",
      body: stream,
      duplex: "half",
    } as RequestInit);
    await expect(readJson(request, 10)).rejects.toThrow("grande");
  });
  it("não expõe conteúdo de JSON inválido", async () => {
    await expect(
      readJson(
        new Request("https://example.invalid", {
          method: "POST",
          body: "private-test-value",
        }),
        200,
      ),
    ).rejects.toThrow("Solicitação inválida");
  });
});
describe("Imagem QR corresponde ao código", () => {
  it("aceita bytes do QR correto", async () => {
    const bytes = await QRCode.toBuffer("TEST-ONLY-PAYLOAD", { width: 300 });
    expect(() => assertQRMatches(bytes, "TEST-ONLY-PAYLOAD")).not.toThrow();
  });
  it("rejeita imagem de outro pagamento", async () => {
    const bytes = await QRCode.toBuffer("DIFFERENT-TEST-PAYLOAD", {
      width: 300,
    });
    expect(() => assertQRMatches(bytes, "TEST-ONLY-PAYLOAD")).toThrow(
      "não corresponde",
    );
  });
  it("rejeita imagem com dimensões excessivas antes de descompactar", () => {
    const b = Buffer.alloc(30);
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]).copy(b);
    b.writeUInt32BE(4000, 16);
    b.writeUInt32BE(4000, 20);
    expect(() => assertQRMatches(b, "test")).toThrow("pixels");
  });
});
describe("Adapter de e-mail opcional", () => {
  const job: MailJob = {
    id: "test-event-id",
    claim_id: "test-claim",
    email: "test@example.invalid",
    order_id: "00000000-0000-4000-8000-000000000001",
    event: "payment_rejected",
  };
  it("envia chave idempotente e somente aviso genérico", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal("fetch", fetchMock);
    expect(
      await new HttpMailProvider("https://provider.invalid", "test-only").send(
        job,
      ),
    ).toBe("sent");
    const args = fetchMock.mock.calls[0][1];
    expect(args.headers["Idempotency-Key"]).toBe(job.id);
    expect(JSON.parse(args.body).to).toBe(job.email);
    expect(Object.keys(JSON.parse(args.body))).toEqual([
      "to",
      "subject",
      "text",
      "html",
    ]);
  });
  it("timeout é incerto e não falha automaticamente repetível", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("timeout")));
    expect(
      await new HttpMailProvider("https://provider.invalid", "test-only").send(
        job,
      ),
    ).toBe("uncertain");
  });
  it("rejeição explícita pode ser revista", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 422 })),
    );
    expect(
      await new HttpMailProvider("https://provider.invalid", "test-only").send(
        job,
      ),
    ).toBe("failed");
  });
  it("não envia evento desconhecido", () =>
    expect(() => mailContent({ ...job, event: "private_note" })).toThrow());
});
describe("Recomendação só usa serviços existentes e ativos", () => {
  it("respeita desativação e categoria administrativa", () => {
    expect(
      recommendation(
        catalog.map((s) => ({ ...s, active: false })),
        catalog[0].slug,
      ),
    ).toBeUndefined();
    expect(
      serviceCategory({ ...catalog[0], category: "Minha categoria" }),
    ).toBe("Minha categoria");
  });
});
