import "server-only";
import { createHash, randomBytes } from "node:crypto";
export const hashToken = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export const newToken = () => randomBytes(32).toString("hex");
export function checkOrigin(request: Request) {
  const origin = request.headers.get("origin");
  const expected = new URL(
    process.env.NEXT_PUBLIC_APP_URL || "https://tarotify.site",
  ).origin;
  const own = new URL(request.url).origin;
  if (
    !origin ||
    !(
      origin === expected ||
      (process.env.NODE_ENV !== "production" && origin === own)
    )
  )
    throw new Error("Origem da solicitação inválida.");
}
export function csvCell(value: unknown) {
  let s = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return '"' + s.replaceAll('"', '""') + '"';
}
