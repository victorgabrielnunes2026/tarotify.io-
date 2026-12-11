import { afterEach, expect, it, vi } from "vitest";
import { checkOrigin } from "../../src/lib/trusted-origins";
afterEach(() => vi.unstubAllEnvs());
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
