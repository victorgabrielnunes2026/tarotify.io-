export const MAX_DELIVERY_SIZE = 20 * 1024 * 1024;

// Consume only the signature, never buffer a whole 20 MB delivery in a Worker.
export async function readFileHeader(response: Response) {
  const range = response.headers.get("content-range");
  const match = range?.match(/^bytes 0-\d+\/(\d+)$/);
  const size =
    response.status === 206 && match
      ? Number(match[1])
      : response.status === 200
        ? Number(response.headers.get("content-length"))
        : 0;
  if (!Number.isSafeInteger(size) || size < 12 || size > MAX_DELIVERY_SIZE) {
    await response.body?.cancel();
    throw new Error("Arquivo sem tamanho válido ou acima de 20 MB.");
  }
  const reader = response.body?.getReader();
  if (!reader) throw new Error("Arquivo indisponível.");
  const header = new Uint8Array(Math.min(64, size));
  let offset = 0;
  try {
    while (offset < header.length) {
      const chunk = await reader.read();
      if (chunk.done) break;
      const take = Math.min(chunk.value.length, header.length - offset);
      header.set(chunk.value.subarray(0, take), offset);
      offset += take;
    }
  } finally {
    await reader.cancel();
  }
  if (offset < 12) throw new Error("Arquivo incompleto.");
  return { header: Buffer.from(header.subarray(0, offset)), size };
}
