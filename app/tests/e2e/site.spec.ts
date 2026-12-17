import { test, expect } from "@playwright/test";
test("home apresenta serviços e contato por e-mail ou redes sociais", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Desvende seus caminhos.",
  );
  await expect(page.locator(".service-card")).toHaveCount(1);
  await expect(page.locator(".service-card")).toContainText(
    "Consulta completa",
  );
  await expect(
    page.getByRole("link", { name: "Conversar com a Tarotify" }),
  ).toHaveAttribute("href", "/contato");
  await expect(
    page.locator(
      'a[href*="checkout"],a[href*="pagamento"],a[href*="wa.me"],a[href*="carta-do-dia"]',
    ),
  ).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("filtra e busca consultas, incluindo estado vazio", async ({ page }) => {
  await page.goto("/consultas");
  await page
    .getByRole("button", { name: "Perguntas avulsas", exact: true })
    .click();
  await expect(page.locator(".service-card")).toHaveCount(3);
  await page
    .getByRole("button", { name: "Consultas especiais", exact: true })
    .click();
  await expect(page.locator(".service-card")).toHaveCount(11);
  await page.getByRole("textbox", { name: "Buscar consulta" }).fill("afrodite");
  await expect(page.locator(".service-card")).toHaveCount(1);
  await page
    .getByRole("textbox", { name: "Buscar consulta" })
    .fill("inexistente");
  await expect(page.getByText("Nenhuma leitura encontrada")).toBeVisible();
  await page.getByRole("button", { name: "Limpar filtros" }).click();
  await expect(page.locator(".service-card")).toHaveCount(14);
});
test("detalhes mostram preço, duração e contratação", async ({ page }) => {
  await page.goto("/consultas/templo-de-afrodite");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Templo de Afrodite",
  );
  await expect(page.locator(".detail-price")).toContainText("75,00");
  await expect(
    page.getByRole("button", { name: "Copiar mensagem" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Contratar esta consulta" }),
  ).toHaveAttribute("href", "/contratar/templo-de-afrodite");
});
test("FAQ expande e navegação mobile fecha após escolha", async ({
  page,
  isMobile,
}) => {
  await page.goto("/perguntas-frequentes");
  await page
    .getByText("O Tarot prevê o futuro com certeza?", { exact: true })
    .click();
  await expect(
    page.getByText("Não. O Tarot é uma linguagem simbólica", { exact: false }),
  ).toBeVisible();
  if (isMobile) {
    await page.getByRole("button", { name: "Abrir menu" }).click();
    await page
      .getByRole("navigation", { name: "Navegação mobile" })
      .getByRole("link", { name: "Consultas", exact: true })
      .click();
    await expect(page).toHaveURL(/\/consultas$/);
    await expect(
      page.getByRole("button", { name: "Abrir menu" }),
    ).toHaveAttribute("aria-expanded", "false");
  }
});
test("página inexistente oferece retorno", async ({ page }) => {
  const response = await page.goto("/consulta-inexistente");
  expect(response?.status()).toBe(404);
  await expect(
    page.getByRole("link", { name: "Voltar ao início" }),
  ).toBeVisible();
});
test("páginas públicas não geram erros de JavaScript", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  for (const route of [
    "/",
    "/sobre",
    "/contato",
    "/consultas/mandala-anual",
    "/politica-de-privacidade",
  ]) {
    await page.goto(route);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  expect(errors).toEqual([]);
});

test("escolha pública de horário acompanha o link de contratação", async ({
  page,
}) => {
  await page.route("**/api/disponibilidade", (route) =>
    route.fulfill({
      json: {
        first: "2026-12-18",
        last: "2026-12-24",
        more: false,
        duration: 10,
        slots: ["2026-12-18 10:30"],
      },
    }),
  );
  await page.goto("/consultas/uma-pergunta");
  await page.getByRole("button", { name: /Escolher dia e horário/ }).click();
  await page.getByRole("button", { name: "10:30" }).click();
  await expect(
    page.getByRole("link", { name: "Contratar esta consulta" }),
  ).toHaveAttribute(
    "href",
    "/contratar/uma-pergunta?horario=2026-12-18+10%3A30",
  );
  await expect(
    page.getByText(/Horário escolhido · 18\/12 às 10:30/),
  ).toBeVisible();
});
