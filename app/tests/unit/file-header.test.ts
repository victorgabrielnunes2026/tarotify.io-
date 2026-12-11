import { describe, expect, it } from "vitest";
import { readFileHeader } from "../../src/lib/file-header";

describe("leitura limitada de arquivos no Worker", () => {
  it("usa o tamanho total de Content-Range e lê só a assinatura", async () => {
    const result = await readFileHeader(
      new Response(new Uint8Array(64), {
        status: 206,
        headers: { "content-range": "bytes 0-63/20971520" },
      }),
    );
    expect(result.size).toBe(20971520);
    expect(result.header.length).toBe(64);
  });
  it("cancela a transmissão mesmo se Storage ignorar Range", async () => {
    let cancelled = false;
    const stream = new ReadableStream({
      pull(c) {
        c.enqueue(new Uint8Array(128));
      },
      cancel() {
        cancelled = true;
      },
    });
    const result = await readFileHeader(
      new Response(stream, { headers: { "content-length": "20971520" } }),
    );
    expect(result.header.length).toBe(64);
    expect(cancelled).toBe(true);
  });
  it("recusa tamanho ausente, arquivo excessivo e assinatura truncada", async () => {
    await expect(
      readFileHeader(new Response(new Uint8Array(64))),
    ).rejects.toThrow();
    await expect(
      readFileHeader(
        new Response(new Uint8Array(64), {
          headers: { "content-length": "20971521" },
        }),
      ),
    ).rejects.toThrow();
    await expect(
      readFileHeader(
        new Response(new Uint8Array(4), {
          headers: { "content-length": "100" },
        }),
      ),
    ).rejects.toThrow();
  });
});
