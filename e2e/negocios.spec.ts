import { expect } from "@playwright/test";
import {
  createBusiness,
  newAddress,
  newPerson,
  signUpAndEnter,
  test,
} from "./helpers";

test("crear el primer negocio como propietario", async ({ page }) => {
  await signUpAndEnter(page, newPerson("Carla"));

  // Solo espacios pasa el control del navegador, pero no el del servidor.
  await page.getByLabel("Nombre del negocio").fill("   ");
  await page.getByRole("button", { name: "Crear negocio" }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Escribe el nombre",
  );

  await createBusiness(page, "Limpiezas Ñandú");
  await expect(page.getByText("Propietario")).toBeVisible();
  await expect(page.getByText("Euro (€)")).toBeVisible();
  await expect(page.getByText("España (península y Baleares)")).toBeVisible();

  await page.goto("/crear-negocio");
  await expect(page).toHaveURL("/panel");
});

test("dos envíos a la vez crean un solo negocio", async ({ page, context }) => {
  await signUpAndEnter(page, newPerson("Doble"));
  const second = await context.newPage();
  await second.goto("/crear-negocio");

  await page.getByLabel("Nombre del negocio").fill("Negocio doble");
  await second.getByLabel("Nombre del negocio").fill("Negocio doble");
  await Promise.all(
    [page, second].map((tab) =>
      tab.getByRole("button", { name: "Crear negocio" }).click(),
    ),
  );
  await Promise.all(
    [page, second].map((tab) => expect(tab).toHaveURL("/panel")),
  );
  await page.reload();
  await expect(page.getByRole("listitem")).toHaveCount(1);
});

test("cada persona solo accede a sus negocios", async ({ page, browser }) => {
  await signUpAndEnter(page, newPerson("Diana"));
  await createBusiness(page, "Negocio de Diana");
  const dianaUrl = page.url();

  const other = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": newAddress() },
  });
  const otherPage = await other.newPage();

  // Sin cuenta.
  await otherPage.goto(dianaUrl);
  await expect(otherPage).toHaveURL("/entrar");

  // Con la cuenta de otra persona.
  await signUpAndEnter(otherPage, newPerson("Eva"));
  await createBusiness(otherPage, "Negocio de Eva");
  const response = await otherPage.goto(dianaUrl);
  expect(response?.status()).toBe(404);
  await expect(otherPage.getByText("Negocio de Diana")).toHaveCount(0);
  await otherPage.goto("/panel");
  await expect(otherPage.getByRole("listitem")).toContainText([
    "Negocio de Eva",
  ]);

  // Diana conserva su acceso.
  expect((await page.goto(dianaUrl))?.status()).toBe(200);
  await other.close();
});
