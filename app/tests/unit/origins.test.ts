import { afterEach, expect, it, vi } from "vitest";
import { checkOrigin } from "../../src/lib/trusted-origins";
afterEach(() => vi.unstubAllEnvs());
it("preview HTTP local exige autorização explícita no build de produção", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "http://127.0.0.1:8787");
  vi.stubEnv("ALLOW_LOCAL_HTTP_ORIGIN", "false");
  const request=new Request("http://127.0.0.1:8787/api/auth",{headers:{origin:"http://127.0.0.1:8787"}});
  expect(()=>checkOrigin(request)).toThrow();
  vi.stubEnv("ALLOW_LOCAL_HTTP_ORIGIN", "true");
  expect(()=>checkOrigin(request)).not.toThrow();
  expect(()=>checkOrigin(new Request("https://tarotify.site/api/auth",{headers:{origin:"http://evil.test"}}))).toThrow();
});
it("aceita domínio oficial mesmo com APP_URL antigo e permite apenas homologação explícita", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://antigo.workers.dev");
  vi.stubEnv("TRUSTED_ORIGINS", "https://teste.workers.dev");
  for (const origin of ["https://tarotify.site", "https://teste.workers.dev"])
    expect(() =>
      checkOrigin(
        new Request("https://interno.workers.dev/api/auth", {
          headers: { origin },
        }),
      ),
    ).not.toThrow();
  for (const origin of [
    "https://tarotify.site.evil.test",
    "https://evil.test",
    "null",
    "http://tarotify.site",
    "https://tarotify.site/",
  ])
    expect(() =>
      checkOrigin(
        new Request("https://tarotify.site/api/auth", { headers: { origin } }),
      ),
    ).toThrow();
  expect(() =>
    checkOrigin(new Request("https://tarotify.site/api/auth")),
  ).toThrow();
});
