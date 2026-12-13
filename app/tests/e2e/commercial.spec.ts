import { test, expect } from "@playwright/test";
test("novo posicionamento e recomendação acessível", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("h1")).toContainText("Desvende seus caminhos.");
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.screenshot({
    path: `../../../outputs/revisao-tarotify-${page.viewportSize()!.width < 600 ? "mobile" : "desktop"}.png`,
    fullPage: true,
  });
  await page.goto("/consultas");
  await page.getByLabel("O que você procura?").selectOption("alem-do-silencio");
  await expect(
    page.getByRole("link", { name: "Conhecer esta consulta" }),
  ).toHaveAttribute("href", "/consultas/alem-do-silencio");
  await page
    .getByRole("button", { name: "Amor e relacionamentos", exact: true })
    .click();
  await expect(page.locator(".service-card")).toHaveCount(2);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page
    .getByRole("button", { name: "Todas as leituras", exact: true })
    .focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".service-card")).toHaveCount(14);
});
test("endpoint público expõe somente contatos e mantém alterações protegidas", async ({
  request,
}) => {
  const response = await request.get("/api/public-contacts");
  expect(response.status()).toBe(200);
  expect(Object.keys(await response.json()).sort()).toEqual([
    "contact_email",
    "instagram_url",
    "tiktok_url",
    "whatsapp",
  ]);
  expect(response.headers()["set-cookie"]).toBeUndefined();
  const changed = await request.post("/api/public-contacts", {
    data: { contact_email: "fake@example.invalid" },
  });
  expect(changed.status()).toBe(405);
});
test("novas páginas administrativas e API de e-mail permanecem protegidas", async ({
  page,
  request,
}) => {
  for (const path of [
    "/admin/diagnostico",
    "/admin/comercial",
    "/admin/emails",
  ]) {
    await page.goto(path);
    await expect(page.locator("main")).not.toContainText(
      "Processar lote de e-mails",
    );
  }
  const response = await request.post("/api/mail", {
    headers: { origin: "https://untrusted.invalid" },
    data: { action: "dispatch" },
  });
  expect(response.ok()).toBe(false);
});
