import { test, expect } from "@playwright/test";
test.beforeEach(async ({ context }) => {
  await context.route("https://www.googletagmanager.com/**", (route) => route.abort());
  await context.route("https://**google-analytics.com/**", (route) => route.abort());
});
test("da visita 2D ao Project NFT com persistência e rotas de Pages", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => localStorage.setItem("metareal:view", "2d"));
  await page.goto("./");
  await page.getByRole("link", { name: "Explorar empreendimentos" }).click();
  await page.getByRole("link", { name: /Eusébio Garden/ }).click();
  await page.getByRole("link", { name: "Fazer visita virtual" }).click();
  await page.getByRole("button", { name: "Lote A02 · Disponível" }).click();
  await page.getByRole("button", { name: "Adquirir terreno" }).click();
  await page.getByRole("button", { name: "Confirmar aquisição" }).click();
  await expect(page.getByText("Land NFT #2 · Terreno adquirido")).toBeVisible();
  await page.getByRole("link", { name: "Configurar residência" }).click();
  await page.getByLabel("Modelo arquitetônico").selectOption("2");
  await page.getByLabel("Piscina", { exact: true }).check();
  await page.getByRole("button", { name: "Ver orçamento" }).click();
  await expect(
    page.getByRole("cell", { name: "Piscina", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Solicitar propostas" }).click();
  await page.getByRole("button", { name: "Aceitar proposta" }).nth(1).click();
  await page.getByRole("button", { name: "Confirmar contratação" }).click();
  await expect(page.getByText(/Proposta #2 · Aceita/)).toBeVisible();
  await page.getByRole("link", { name: "Consultar meu patrimônio" }).click();
  await expect(
    page.getByRole("heading", { name: "Project NFT #2" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Land NFT #2" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Project NFT #2" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});
test("carrega assets e metadados no subdiretório e abre uma rota direta em celular", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const img = page.locator(".hero-art img");
  await expect(img).toBeVisible();
  expect(
    await img.evaluate((el) => (el as HTMLImageElement).naturalWidth),
  ).toBeGreaterThan(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  const meta = await request.get("metadata/lot-40.json");
  expect(meta.status()).toBe(200);
  expect((await meta.json()).name).toContain("Aquiraz");
  await page.getByRole("button", { name: "Abrir menu" }).click();
  await page.getByRole("link", { name: "Meu patrimônio", exact: true }).click();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Meu patrimônio", exact: true }),
  ).toBeVisible();
});

test("entra no mapa automaticamente quando WebGL está indisponível", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const orig = HTMLCanvasElement.prototype.getContext;
    Object.defineProperty(HTMLCanvasElement.prototype, "getContext", {
      value: function (
        this: HTMLCanvasElement,
        kind: string,
        ...args: unknown[]
      ) {
        return kind.startsWith("webgl")
          ? null
          : Reflect.apply(orig, this, [kind, ...args]);
      },
    });
  });
  await page.goto("./#/visita/ocean");
  await expect(page.getByRole("button", { name: "Mapa 2D" })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: "Maquete 3D" }).click();
  await expect(
    page.getByRole("button", { name: "Lote A03 · Disponível" }),
  ).toBeVisible();
});
