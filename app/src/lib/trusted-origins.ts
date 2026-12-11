export function checkOrigin(request: Request) {
  const allowed = new Set(["https://tarotify.site"]);
  for (const value of [
    process.env.NEXT_PUBLIC_APP_URL,
    ...(process.env.TRUSTED_ORIGINS || "").split(","),
  ]) {
    if (!value?.trim()) continue;
    try {
      const url = new URL(value.trim());
      if (
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.pathname !== "/"
      )
        continue;
      if (
        url.protocol === "https:" ||
        ((process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_HTTP_ORIGIN === "true") &&
          url.protocol === "http:" &&
          ["localhost", "127.0.0.1"].includes(url.hostname))
      )
        allowed.add(url.origin);
    } catch {
      /* Invalid configuration does not expand the allowlist. */
    }
  }
  if (process.env.NODE_ENV !== "production") {
    const own = new URL(request.url);
    if (["localhost", "127.0.0.1"].includes(own.hostname))
      allowed.add(own.origin);
  }
  const origin = request.headers.get("origin");
  if (!origin || !allowed.has(origin))
    throw new Error(
      "Origem da solicitação inválida. Acesse https://tarotify.site ou solicite a configuração do endereço de homologação.",
    );
}
