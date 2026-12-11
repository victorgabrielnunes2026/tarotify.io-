import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  signOut: vi.fn(),
  getUser: vi.fn(),
  updateUser: vi.fn(),
  resetPasswordForEmail: vi.fn(),
}));
vi.mock("@/lib/supabase/server", () => ({ db: async () => ({ auth }) }));
vi.mock("server-only", () => ({}));
import { POST } from "../../src/app/api/auth/route";
const request = (
  mode: string,
  origin = "https://tarotify.site",
  extra: object = {},
) =>
  new Request("https://tarotify.worker.invalid/api/auth", {
    method: "POST",
    headers: { Origin: origin, "Content-Type": "application/json" },
    body: JSON.stringify({ mode, ...extra }),
  });
describe("Rotas de autenticação com provedor Supabase simulado", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_APP_URL", "https://tarotify.site");
    vi.stubEnv("TRUSTED_ORIGINS", "");
    vi.clearAllMocks();
  });
  afterEach(() => vi.unstubAllEnvs());
  it("aceita cadastro no domínio oficial e usa callback canônico", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    const r = await POST(
      request("signup", undefined, {
        email: "test@example.invalid",
        password: "senha-de-teste-123",
      }),
    );
    expect(r.status).toBe(200);
    expect((await r.json()).message).toContain("confirmar");
    expect(auth.signUp).toHaveBeenCalledWith(
      expect.objectContaining({
        options: { emailRedirectTo: "https://tarotify.site/auth/callback" },
      }),
    );
  });
  it("login válido retorna sessão", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session: { access_token: "TEST-ONLY" } },
      error: null,
    });
    const r = await POST(
      request("login", undefined, {
        email: "test@example.invalid",
        password: "senha-de-teste-123",
      }),
    );
    expect((await r.json()).ok).toBe(true);
  });
  it("login inválido não expõe detalhes internos", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: { message: "private diagnostic" },
    });
    const r = await POST(
      request("login", undefined, {
        email: "test@example.invalid",
        password: "senha-de-teste-123",
      }),
    );
    expect(r.status).toBe(400);
    expect(await r.text()).not.toContain("private diagnostic");
  });
  it("logout chama Supabase e confirma encerramento", async () => {
    auth.signOut.mockResolvedValue({ error: null });
    const r = await POST(request("logout"));
    expect(r.status).toBe(200);
    expect(auth.signOut).toHaveBeenCalledOnce();
  });
  it("falha no logout não é apresentada como sucesso", async () => {
    auth.signOut.mockResolvedValue({ error: { message: "failure" } });
    expect((await POST(request("logout"))).status).toBe(400);
  });
  it("origem maliciosa não alcança autenticação", async () => {
    expect(
      (
        await POST(
          request("signup", "https://tarotify.site.evil.invalid", {
            email: "test@example.invalid",
            password: "senha-de-teste-123",
          }),
        )
      ).status,
    ).toBe(400);
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("senha fraca é recusada antes do provedor", async () => {
    expect(
      (
        await POST(
          request("signup", undefined, {
            email: "test@example.invalid",
            password: "123",
          }),
        )
      ).status,
    ).toBe(400);
    expect(auth.signUp).not.toHaveBeenCalled();
  });
});
