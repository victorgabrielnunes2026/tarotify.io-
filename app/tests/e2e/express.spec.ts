import { test, expect } from "@playwright/test";

test("a busca e o modal cabem em telas estreitas e intermediárias", async ({
  page,
  isMobile,
}) => {
  await page.goto("/consultas");
  for (const width of isMobile ? [320, 390] : [768, 870, 960, 1024, 1120]) {
    await page.setViewportSize({ width, height: 740 });
    await page.evaluate(() => document.fonts.ready);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page
      .getByRole("button", { name: "Contratar consulta", exact: true })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toBeVisible();
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth),
    ).toBe(true);
    await dialog.getByRole("button", { name: "Fechar" }).click();
    await expect(dialog).toBeHidden();
  }
});

test("Express vem antes de 1 pergunta e participa da busca sem virar uma página", async ({
  page,
}) => {
  await page.goto("/consultas");
  const titles = await page.locator(".service-card h3").allTextContents();
  expect(titles.indexOf("Pergunta Express")).toBeGreaterThanOrEqual(0);
  expect(titles.indexOf("1 pergunta")).toBe(
    titles.indexOf("Pergunta Express") + 1,
  );
  const search = page.getByLabel("Buscar consulta");
  await search.fill("baralho cigano");
  const card = page.locator(".service-card");
  await expect(card).toHaveCount(1);
  await expect(card).toContainText("Atendimento Express");
  await expect(card.locator("dt")).toHaveText([
    "1 pergunta",
    "2 perguntas",
    "3 perguntas",
  ]);
  await expect(card.locator("dd")).toHaveText([
    "R$ 7,00",
    "R$ 13,00",
    "R$ 20,00",
  ]);
  await expect(card).toContainText("até 24 horas");
  await expect(card.locator("a")).toHaveCount(0);
  await expect(page.getByText("Nenhuma leitura encontrada")).toHaveCount(0);
  await page.getByRole("button", { name: "Consultas especiais" }).click();
  await expect(card).toHaveCount(0);
  await page.getByRole("button", { name: "Consultas gerais" }).click();
  await expect(card).toHaveCount(1);
});

test("Express funciona sem login, valida, abre só o WhatsApp e limpa o formulário", async ({
  page,
}) => {
  const opened: string[] = [];
  const writes: string[] = [];
  await page.exposeFunction("captureLink", (url: string) => {
    opened.push(url);
  });
  await page.addInitScript(() => {
    window.open = (url) => {
      (window as unknown as { captureLink: (s: string) => void }).captureLink(
        String(url),
      );
      return null;
    };
  });
  await page.goto("/consultas");
  page.on("request", (req) => {
    if (req.method() === "POST" || req.url().includes("TesteExpress"))
      writes.push(req.url());
  });
  const trigger = page.getByRole("button", {
    name: "Contratar consulta",
    exact: true,
  });
  await trigger.click();
  const dialog = page.getByRole("dialog", { name: "Pergunta Express" });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("Somente Pix");
  const total = dialog.locator("strong");
  const count = dialog.getByLabel("Quantidade de perguntas");
  await expect(total).toHaveText("R$ 7,00");
  await expect(dialog).toContainText("confirmação manual");
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  const name = dialog.getByLabel("Seu nome");
  const question = dialog.getByLabel("Sua pergunta");
  const context = dialog.getByLabel("Contexto adicional", { exact: false });
  const send = dialog.getByRole("button", {
    name: "Enviar solicitação pelo WhatsApp",
  });
  await send.click();
  await name.fill("TesteExpress & Cia");
  await question.fill("  ");
  await dialog.getByLabel("Tarô").check();
  await send.click();
  expect(opened).toHaveLength(0);
  await question.fill("Como lidar com A & B? #1");
  await send.click();
  await expect.poll(() => opened.length).toBe(1);
  const url = new URL(opened[0]);
  expect(url.origin + url.pathname).toBe("https://wa.me/554831976814");
  const text = url.searchParams.get("text")!.replace(/\u00a0/g, " ");
  for (const value of [
    "Pergunta Express",
    "1 pergunta por R$ 7,00 no total",
    "TesteExpress & Cia",
    "Baralho: Tarô",
    "Como lidar com A & B? #1",
    "chave Pix",
    "comprovante",
  ])
    expect(text).toContain(value);
  expect(text).not.toContain("Contexto:");
  await context.fill("Orientação + decisão\nÉ importante.");
  await dialog.getByLabel("Baralho Cigano").check();
  await count.selectOption("2");
  await expect(total).toHaveText("R$ 13,00");
  await expect(dialog.getByLabel("Pergunta 1")).toHaveValue(
    "Como lidar com A & B? #1",
  );
  await send.click();
  await expect(dialog.getByLabel("Pergunta 2")).toBeFocused();
  await dialog.getByLabel("Pergunta 2").fill("Por onde começar?");
  await send.click();
  await expect.poll(() => opened.length).toBe(2);
  const second = new URL(opened[1]).searchParams
    .get("text")!
    .replace(/\u00a0/g, " ");
  expect(second).toContain("2 perguntas por R$ 13,00 no total");
  expect(second).toContain("Pergunta 2: Por onde começar?");
  expect(second).toContain("Baralho: Baralho Cigano");
  expect(second).toContain("Contexto: Orientação + decisão\nÉ importante.");
  await count.selectOption("3");
  await expect(total).toHaveText("R$ 20,00");
  await dialog.getByLabel("Pergunta 3").fill("  ");
  await send.click();
  await expect(dialog.getByLabel("Pergunta 3")).toBeFocused();
  await dialog.getByLabel("Pergunta 3").fill("O que devo observar?");
  await send.click();
  await expect.poll(() => opened.length).toBe(3);
  const third = new URL(opened[2]).searchParams
    .get("text")!
    .replace(/\u00a0/g, " ");
  expect(third).toContain("3 perguntas por R$ 20,00 no total");
  expect(third).toContain("Pergunta 1: Como lidar com A & B? #1");
  expect(third).toContain("Pergunta 2: Por onde começar?");
  expect(third).toContain("Pergunta 3: O que devo observar?");
  await count.selectOption("1");
  await send.click();
  await expect.poll(() => opened.length).toBe(4);
  expect(new URL(opened[3]).searchParams.get("text")).not.toMatch(
    /Pergunta [23]:/,
  );
  await count.selectOption("3");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await expect(count).toHaveValue("1");
  await expect(total).toHaveText("R$ 7,00");
  await expect(name).toHaveValue("");
  await expect(question).toHaveValue("");
  await expect(context).toHaveValue("");
  await expect(dialog.getByLabel("Baralho Cigano")).not.toBeChecked();
  await dialog.getByRole("button", { name: "Fechar" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/consultas$/);
  expect(writes).toEqual([]);
  expect(
    await page.evaluate(() => JSON.stringify([localStorage, sessionStorage])),
  ).not.toContain("TesteExpress");
});
