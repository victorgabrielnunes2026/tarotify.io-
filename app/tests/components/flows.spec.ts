import { test, expect } from "@playwright/test";
test.afterEach(async ({ page }) => {
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("agenda apresenta dados, filtros e quatro visualizações", async ({
  page,
}, info) => {
  await page.clock.setFixedTime(new Date("2026-12-14T12:00:00Z"));
  await page.goto("/?view=calendar");
  await page.getByLabel("Data de referência").fill("2026-12-15");
  await expect(page.locator(".appointment-card")).toHaveCount(4);
  await page.getByLabel("Cliente", { exact: true }).fill("Ana");
  await expect(page.locator(".appointment-card")).toHaveCount(1);
  await expect(page.locator(".appointment-card")).toContainText(
    "Observação administrativa",
  );
  await page.getByLabel("Visualização da agenda").selectOption("day");
  await expect(page.locator(".appointment-card")).toHaveCount(1);
  await page.getByLabel("Visualização da agenda").selectOption("week");
  await expect(page.locator(".appointment-card")).toHaveCount(1);
  await page.getByLabel("Cliente", { exact: true }).fill("");
  await page.getByLabel("Visualização da agenda").selectOption("list");
  await expect(page.locator(".appointment-card")).toHaveCount(1);
  await page.getByLabel("Visualização da agenda").selectOption("month");
  await page.screenshot({
    path: `../../work/agenda-${info.project.name}.png`,
    fullPage: true,
  });
});
test("contratação mostra emergência +50% e envia modalidade sem preço", async ({
  page,
}) => {
  let body: Record<string, unknown> = {};
  await page.route("**/api/action", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { data: "order-test" } });
  });
  await page.goto("/?view=checkout");
  await expect(
    page.getByRole("list", { name: /Formas de pagamento/ }),
  ).toContainText("Cartão de débito");
  await page.getByLabel(/Atendimento de emergência/).check();
  await expect(page.locator(".order-summary")).toContainText("120,00");
  await page.route("**/api/disponibilidade", (route) =>
    route.fulfill({
      json: {
        first: "2026-12-17",
        last: "2026-12-23",
        emergency: true,
        duration: 60,
        more: true,
        slots: ["2026-12-18 09:00"],
      },
    }),
  );
  await page.locator(".preview-toggle").click();
  await page.getByRole("button", { name: "09:00" }).click();
  await page.getByLabel("Seu nome", { exact: true }).fill("Cliente teste");
  await page
    .getByLabel("Contato para o atendimento")
    .fill("teste@example.invalid");
  await page.getByRole("checkbox").last().check();
  await page
    .getByRole("button", { name: "Criar pedido para pagamento" })
    .click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-navigation",
    "/conta/pedidos/order-test",
  );
  expect(body.emergency).toBe(true);
  expect(body.start).toBe("2026-12-18 09:00");
  expect(body).not.toHaveProperty("amount_cents");
});
test("upload envia comprovante e mantém mensagem de análise manual", async ({
  page,
}) => {
  const phases: string[] = [];
  await page.route("**/api/payment-files", async (route) => {
    const b = route.request().postDataJSON();
    phases.push(b.phase);
    await route.fulfill({
      json:
        b.phase === "prepare"
          ? {
              signedUrl: "http://127.0.0.1:5174/test-upload",
              path: "test-path",
            }
          : { ok: true },
    });
  });
  await page.route("**/test-upload", (route) =>
    route.fulfill({ status: 200, body: "" }),
  );
  await page.goto("/?view=receipt");
  await expect(page.locator("canvas")).toBeVisible();
  await page.getByLabel(/Enviar comprovante/).setInputFiles({
    name: "teste.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.4 test only"),
  });
  await page
    .getByRole("button", { name: "Enviar arquivo", exact: true })
    .click();
  await expect(page.getByRole("status")).toContainText(
    "aguardando aprovação manual",
  );
  expect(phases).toEqual(["prepare", "finish"]);
});
test("calendário trata conflito e confirma após atualizar disponibilidade", async ({
  page,
}) => {
  let attempts = 0;
  await page.route("**/api/action", async (route) => {
    const b = route.request().postDataJSON();
    if (b.action === "slots")
      await route.fulfill({
        json: { data: [{ starts_at: "2026-12-15T12:00:00Z" }] },
      });
    else {
      attempts++;
      await route.fulfill(
        attempts === 1
          ? {
              status: 400,
              json: { error: "Este horário acabou de ser reservado." },
            }
          : { json: { data: "appointment-test" } },
      );
    }
  });
  await page.goto("/?view=booking#" + "a".repeat(64));
  await page
    .getByRole("button", { name: "15 de 2026-12", exact: true })
    .click();
  await page.getByRole("button", { name: "09:00", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar este horário" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "acabou de ser reservado",
  );
  await page.getByRole("button", { name: "Atualizar disponibilidade" }).click();
  await page.getByRole("button", { name: "09:00", exact: true }).click();
  await page.getByRole("button", { name: "Confirmar este horário" }).click();
  await expect(page.getByRole("status")).toContainText(
    "Agendamento confirmado",
  );
  expect(new URL(page.url()).hash).toBe("");
});
test("formulários de cadastro e login exibem confirmação", async ({ page }) => {
  await page.route("**/api/auth", async (route) => {
    const b = route.request().postDataJSON();
    await route.fulfill({
      json:
        b.mode === "signup"
          ? { ok: false, message: "Confira seu e-mail para confirmar a conta." }
          : { ok: true },
    });
  });
  await page.goto("/?view=auth");
  await page
    .getByRole("button", { name: "Criar uma conta", exact: true })
    .click();
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("teste@example.invalid");
  await page.getByLabel(/^Senha/).fill("senha-teste-1234");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("confirmar a conta");
  await expect(page.getByRole("status")).toContainText("pasta de spam");
  await page.getByRole("button", { name: "Já tenho uma conta" }).click();
  await expect(page.getByRole("status")).toBeEmpty();
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-navigation",
    "/conta",
  );
});
test("aprovação solicita conferência e rejeição envia motivo", async ({
  page,
}) => {
  const decisions: boolean[] = [];
  await page.route("**/api/action", async (route) => {
    decisions.push(route.request().postDataJSON().approve);
    await route.fulfill({ json: { ok: true } });
  });
  await page.goto("/?view=review");
  await page
    .getByLabel("Orientação ao cliente / motivo")
    .fill("Crédito não identificado no banco");
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect.poll(() => decisions.length).toBe(1);
  expect(decisions[0]).toBe(false);
  await page.getByLabel("Decisão").selectOption("approve");
  await page
    .getByLabel(/Identificador da transferência/)
    .fill("TEST-REFERENCE");
  page.once("dialog", async (dialog) => {
    expect(dialog.message()).toContain("crédito real");
    await dialog.accept();
  });
  await page.getByRole("button", { name: "Salvar", exact: true }).click();
  await expect.poll(() => decisions.length).toBe(2);
  expect(decisions[1]).toBe(true);
});

test("pagamento só envia o identificador e mantém os dados do cartão fora do site", async ({
  page,
}) => {
  await page.route("**/api/payments/mercadopago/checkout", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      order: "10000000-0000-4000-8000-000000000001",
    });
    await route.fulfill({
      status: 503,
      json: { error: "Checkout indisponível" },
    });
  });
  await page.goto("/?view=payment");
  const options = page.getByRole("list", { name: /Formas de pagamento/ });
  await expect(options.getByRole("listitem")).toHaveText([
    "Pix",
    "Cartão de crédito à vista",
    "Cartão de débito",
  ]);
  await expect(page.locator("input, iframe")).toHaveCount(0);
  await page.getByRole("button", { name: "Pagar com Mercado Pago" }).click();
  await expect(page.getByRole("alert")).toHaveText("Checkout indisponível");
});

test("recuperação orienta a verificar spam sem revelar se a conta existe", async ({
  page,
}) => {
  await page.route("**/api/auth", (route) =>
    route.fulfill({
      json: { message: "Se houver uma conta, enviaremos as instruções." },
    }),
  );
  await page.goto("/?view=auth");
  await page.getByRole("button", { name: "Esqueci minha senha" }).click();
  await page
    .getByLabel("E-mail", { exact: true })
    .fill("teste@example.invalid");
  await page.getByRole("button", { name: "Enviar recuperação" }).click();
  await expect(page.getByRole("status")).toContainText(
    "conta@auth.tarotify.site",
  );
  await expect(page.getByRole("status")).toContainText("pasta de spam");
});

test("carrinho soma unidades e preserva perguntas ao remover uma leitura", async ({
  page,
}) => {
  let body: Record<string, unknown> = {};
  await page.route("**/api/action", async (route) => {
    body = route.request().postDataJSON();
    await route.fulfill({ json: { data: "cart-test" } });
  });
  await page.route("**/api/disponibilidade", (route) =>
    route.fulfill({
      json: {
        first: "2026-12-17",
        last: "2026-12-23",
        duration: 60,
        more: true,
        slots: ["2026-12-18 09:00", "2026-12-18 14:00"],
      },
    }),
  );
  await page.goto("/?view=checkout");
  await page
    .getByRole("button", { name: "Aumentar quantidade de Consulta completa" })
    .click();
  await expect(page.locator(".cart-total")).toContainText("160,00");
  await page.getByLabel("Adicionar outra leitura").selectOption({ index: 1 });
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await expect(page.locator(".cart-total")).toContainText("167,00");
  await page.getByLabel("Pergunta 1").fill("Pergunta privada");
  await page.getByLabel("Contexto adicional").nth(1).fill("Segunda leitura");
  await page.getByRole("button", { name: "Remover leitura 1" }).click();
  await expect(page.locator(".cart-total")).toContainText("87,00");
  await expect(page.getByLabel("Pergunta 1")).toHaveValue("Pergunta privada");
  await expect(page.getByLabel("Contexto adicional").first()).toHaveValue(
    "Segunda leitura",
  );
  await expect(page.getByLabel(/Atendimento de emergência/)).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  await page.getByLabel("Seu nome", { exact: true }).fill("Cliente teste");
  await page
    .getByLabel("Contato para o atendimento")
    .fill("teste@example.invalid");
  await page.getByRole("checkbox").last().check();
  await page
    .getByRole("button", { name: "Criar pedido para pagamento" })
    .click();
  await expect(page.getByRole("alert")).toContainText("Escolha o horário");
  for (const [i, time] of ["09:00", "14:00"].entries()) {
    const pick = page.locator(".slot-preview").nth(i);
    await pick.locator(".preview-toggle").click();
    await pick.getByRole("button", { name: time }).click();
    await expect(pick.locator(".slot-choice")).toContainText(time);
  }
  await page
    .getByRole("button", { name: "Criar pedido para pagamento" })
    .click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-navigation",
    "/conta/pedidos/cart-test",
  );
  expect(body.action).toBe("cart");
  expect(body.items).toEqual([
    {
      service: expect.any(String),
      questions: [],
      context: "Segunda leitura",
      start: "2026-12-18 09:00",
    },
    {
      service: expect.any(String),
      start: "2026-12-18 14:00",
      questions: ["Pergunta privada"],
      context: "",
    },
  ]);
});

test("emergência selecionável calcula acréscimo e aguarda autorização antes do pedido", async ({
  page,
}) => {
  await page.goto("/?view=emergency-request");
  const urgency = page.getByLabel(/Atendimento de emergência/);
  await expect(urgency).toBeEnabled();
  await urgency.check();
  await expect(page.locator(".cart-total")).toContainText("120,00");
  await expect(
    page.getByRole("button", { name: "Aguardando autorização de emergência" }),
  ).toBeDisabled();
  const mail = await page
    .getByRole("link", { name: "Solicitar por e-mail" })
    .getAttribute("href");
  expect(mail).toContain("mailto:contato@example.invalid?");
  expect(mail).not.toContain("teste@");
  await expect(
    page.getByRole("link", { name: "Redes sociais" }),
  ).toHaveAttribute("href", "/contato");
  await page.getByRole("button", { name: "Verificar autorização" }).click();
  await expect(
    page.getByText("Ainda não há autorização para esta leitura."),
  ).toBeVisible();
  await urgency.uncheck();
  await expect(page.locator(".cart-total")).toContainText("80,00");
  await expect(
    page.getByRole("button", { name: "Criar pedido para pagamento" }),
  ).toBeEnabled();
});
test("atalho de crédito abre o mesmo checkout sem receber dados do cartão", async ({
  page,
}) => {
  await page.goto("/?view=payment");
  await page.route("**/api/payments/mercadopago/checkout", async (route) => {
    expect(route.request().postDataJSON()).toEqual({
      order: "10000000-0000-4000-8000-000000000001",
    });
    await route.fulfill({ status: 503, json: { error: "Indisponível" } });
  });
  await page.getByText("Como pagar com cartão de crédito?").click();
  await page
    .getByRole("button", { name: "Continuar para escolher crédito" })
    .click();
  await expect(page.getByRole("alert")).toHaveText("Indisponível");
  await expect(page.locator("iframe,input")).toHaveCount(0);
});

test("prévia por serviço, semana e emergência sem criar reserva", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/api/disponibilidade", async (route) => {
    requests++;
    const body = route.request().postDataJSON();
    expect(Object.keys(body).sort()).toEqual(["emergency", "service", "week"]);
    if (requests === 1) return route.fulfill({ status: 503 });
    await route.fulfill({
      json: {
        first: body.week ? "2026-12-23" : "2026-12-16",
        last: body.week ? "2026-12-29" : "2026-12-22",
        duration: 60,
        emergency: body.emergency,
        more: !body.week,
        slots: body.week
          ? []
          : body.emergency
            ? ["2026-12-16 16:00"]
            : ["2026-12-17 09:30", "2026-12-18 13:00"],
      },
    });
  });
  await page.goto("/?view=checkout");
  await page.getByLabel("Seu nome", { exact: true }).fill("Teste");
  await page.getByRole("button", { name: /Ver horários disponíveis/ }).click();
  await expect(page.getByRole("alert")).toContainText("consultar a agenda");
  await page.getByRole("button", { name: "Atualizar horários" }).click();
  await expect(page.locator(".preview-times")).toHaveText("09:30");
  await page.getByRole("button", { name: "09:30" }).click();
  await expect(page.locator(".slot-choice")).toContainText("17/12 às 09:30");
  await page.locator(".slot-preview").screenshot({
    path: "../../work/previa-" + test.info().project.name + ".png",
  });
  await page.getByRole("button", { name: /18\/12/ }).click();
  await expect(page.locator(".preview-times")).toHaveText("13:00");
  await page.getByRole("button", { name: "Próxima semana" }).click();
  await expect(page.getByText(/Sem horários livres/)).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Próxima semana" }),
  ).toBeDisabled();
  await page.getByLabel(/Atendimento de emergência/).check();
  await expect(page.locator(".preview-times")).toHaveText("16:00");
  await expect(page.locator(".slot-choice")).toContainText("Escolha um dia");
  await expect(page.getByLabel("Seu nome", { exact: true })).toHaveValue(
    "Teste",
  );
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth + 1,
    ),
  ).toBe(true);
  expect(requests).toBe(4);
});

test("Excel privado aplica filtros e baixa arquivo para o administrador", async ({
  page,
}) => {
  await page.route("**/api/report/financial?*", (route) => {
    const q = new URL(route.request().url()).searchParams;
    expect(q.get("method")).toBe("pix");
    expect(q.get("status")).toBe("paid");
    expect(q.get("service")).toBeTruthy();
    return route.fulfill({
      json: [
        {
          id: "42",
          basket: "42",
          service: "Uma pergunta",
          created: "2026-04-04",
          paid: "2026-04-05",
          state: "paid",
          method: "pix",
          due: 700,
          received: 700,
          fee: 35,
          refund: 0,
        },
      ],
    });
  });
  await page.goto("/?view=financial");
  await page
    .getByRole("combobox", { name: "Consulta", exact: true })
    .selectOption({ index: 1 });
  await page
    .getByRole("combobox", { name: "Método de pagamento", exact: true })
    .selectOption("pix");
  await page
    .getByRole("combobox", { name: "Status do pagamento", exact: true })
    .selectOption("paid");
  const download = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Exportar relatório financeiro" })
    .click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("Tarotify-2026-01-01-2026-12-31.xlsx");
  await file.saveAs("../../work/test-" + test.info().project.name + ".xlsx");
  await expect(page.getByRole("status")).toContainText("1 leitura");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth + 1,
    ),
  ).toBe(true);
});
