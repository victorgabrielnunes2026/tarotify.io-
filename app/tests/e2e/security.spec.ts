import { test, expect } from "@playwright/test";

test("requisições externas não alteram dados", async ({ request }) => {
  for (const route of [
    "/api/action",
    "/api/auth",
    "/api/upload",
    "/api/manage",
    "/api/payment-files",
  ]) {
    const r = await request.post(route, {
      headers: { origin: "https://example.invalid" },
      data: { action: "review" },
    });
    expect(r.status()).toBe(400);
    expect((await r.json()).error).toContain("Origem");
  }
});

test("relatórios e arquivos não são públicos", async ({ request }) => {
  for (const route of [
    "/api/report",
    "/api/report/financial?from=2026-01-01&to=2026-12-31&service=&method=&status=",
    "/api/payment-files?kind=receipt&id=00000000-0000-4000-8000-000000000001",
    "/api/files/00000000-0000-4000-8000-000000000001",
  ]) {
    const r = await request.get(route);
    expect(r.ok()).toBe(false);
    expect(r.headers()["content-type"]).not.toContain("text/csv");
  }
});

test("contato oferece e-mail e redes sociais e informa o formato", async ({
  page,
}) => {
  await page.goto("/contato");
  await expect(
    page.locator('main a[href="mailto:tarotify7@gmail.com"]'),
  ).toBeVisible();
  await expect(
    page.locator('main a[href="https://www.instagram.com/tarotify__/"]'),
  ).toBeVisible();
  await expect(page.locator("main")).toContainText("áudio");
  await expect(page.locator("main")).toContainText("foto");
});

test("endereços HTML antigos redirecionam para as páginas correspondentes", async ({
  page,
}) => {
  await page.goto("/consultas/mandala-anual.html");
  await expect(page).toHaveURL(/\/consultas\/mandala-anual$/);
  await expect(page.locator("h1")).toHaveText("Mandala Anual");
});

test("o antigo checkout está encerrado", async ({ request }) => {
  const response = await request.post("/api/payments/mercadopago/checkout");
  expect(response.status()).toBe(410);
  expect(await response.json()).not.toHaveProperty("url");
});

test("prévia exige a origem correta, controla o escopo e não expõe pedidos", async ({
  request,
}) => {
  const id = "00000000-0000-4000-8000-000000000001";
  const query = { service: id, emergency: false, week: 0 };
  for (const data of [
    { ...query },
    { ...query, week: 26 },
    { ...query, order: id },
    { ...query, duration: 1 },
    { order: id, week: 0 },
    query,
  ]) {
    const response = await request.post("/api/disponibilidade", {
      headers: {
        origin:
          data === query ? "https://example.invalid" : "https://tarotify.site",
      },
      data,
    });
    expect(response.status()).toBe(400);
    expect(response.headers()["cache-control"]).toContain("no-store");
    expect(await response.text()).toBe("");
  }
});
