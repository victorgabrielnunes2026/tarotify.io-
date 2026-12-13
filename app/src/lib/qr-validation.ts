import jsQR from "jsqr";
import { PNG } from "pngjs";
import jpeg from "jpeg-js";
import { readBytes } from "./request-body";

const MAX_PIXELS = 1_000_000;
/** No network URLs embedded in an image are followed. Only exact payload equality is accepted. */
export function assertQRMatches(bytes: Uint8Array, payload: string) {
  const input = Buffer.from(bytes);
  let decoded: { width: number; height: number; data: Uint8Array };
  try {
    if (
      input
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
    ) {
      if (input.length < 24) throw new Error();
      const w = input.readUInt32BE(16),
        h = input.readUInt32BE(20);
      if (!w || !h || w * h > MAX_PIXELS) throw new Error();
      decoded = PNG.sync.read(input, { checkCRC: true });
    } else if (input[0] === 255 && input[1] === 216) {
      decoded = jpeg.decode(input, {
        useTArray: true,
        maxResolutionInMP: 1,
        maxMemoryUsageInMB: 32,
      });
    } else throw new Error();
    if (decoded.width * decoded.height > MAX_PIXELS) throw new Error();
  } catch {
    throw new Error(
      "Use QR em PNG ou JPG com até 1 milhão de pixels (por exemplo, 1000 × 1000).",
    );
  }
  const result = jsQR(
    new Uint8ClampedArray(decoded.data),
    decoded.width,
    decoded.height,
  );
  if (!result || result.data !== payload)
    throw new Error(
      "O QR não corresponde exatamente ao Pix Copia e Cola configurado. Confira o arquivo no Nubank.",
    );
}
export async function verifyQRResponse(response: Response, payload: string) {
  if (!response.ok) throw new Error("Imagem QR indisponível.");
  assertQRMatches(await readBytes(response, 5 * 1024 * 1024), payload);
}
