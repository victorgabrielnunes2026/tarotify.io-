import { test, expect } from "@playwright/test";

test("conteúdo público conserva cabeçalhos de segurança e imagem estática", async ({
  request,
}) => {
  const response = await request.get("/contato");
  expect(response.headers()["x-content-type-options"]).toBe("nosniff");
  expect(response.headers()["x-frame-options"]).toBe("DENY");
  const image = await request.get("/imagens/compartilhamento.png");
  expect(image.ok()).toBe(true);
  expect(image.headers()["content-type"]).toContain("image/png");
});

test("rotas privadas não entram em cache público", async ({ request }) => {
  for (const path of [
    "/conta",
    "/entrar",
    "/agendar/00000000-0000-4000-8000-000000000001",
  ]) {
    const response = await request.get(path);
    expect(response.headers()["cache-control"]).toContain("no-store");
  }
});
