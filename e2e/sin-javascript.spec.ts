import { expect, type Browser, type Page } from "@playwright/test";
import {
  createBusiness,
  findMails,
  newPerson,
  signUpAndEnter,
  test,
} from "./helpers";

/**
 * Abre una pantalla del negocio con la misma sesión y sin JavaScript: los
 * formularios se envían como antes de que la página termine de cargar.
 */
async function openEarly(page: Page, browser: Browser, screen: string) {
  const slug = new URL(page.url()).pathname.split("/")[2];
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const early = await context.newPage();
  await early.goto(`/panel/${slug}/${screen}`);
  return early;
}

test("la marca se guarda aunque la página no haya terminado de cargar", async ({
  page,
  browser,
}) => {
  await signUpAndEnter(page, newPerson("Alma"));
  await createBusiness(page, "Limpiezas Alma");
  const early = await openEarly(page, browser, "ajustes");
  await early.getByLabel("Nombre del negocio").fill("Limpiezas Alba");
  await early.getByRole("button", { name: "Guardar marca" }).click();
  await expect(early.getByText("Marca guardada.")).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Limpiezas Alba" }),
  ).toBeVisible();
  await early.context().close();
});

test("los ajustes se guardan aunque la página no haya terminado de cargar", async ({
  page,
  browser,
}) => {
  await signUpAndEnter(page, newPerson("Nora"));
  await createBusiness(page, "Limpiezas Nora");
  const early = await openEarly(page, browser, "ajustes");
  const phone = early.getByLabel("Teléfono (opcional)");
  await phone.fill("abc");
  await early.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(early.getByText("Escribe un teléfono válido")).toBeVisible();
  await expect(phone).toHaveValue("abc");
  await phone.fill("600 123 456");
  await early.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(early.getByText("Ajustes guardados.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("600 123 456")).toBeVisible();
  await early.context().close();
});

test("se puede invitar aunque la página no haya terminado de cargar", async ({
  page,
  browser,
}) => {
  await signUpAndEnter(page, newPerson("Iris"));
  await createBusiness(page, "Limpiezas Iris");
  await page.getByRole("link", { name: "Marca y ajustes" }).click();
  await page.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
  const { email } = newPerson("Invitada");
  const early = await openEarly(page, browser, "equipo");
  await early.getByLabel("Correo de la persona").fill(email);
  await early.getByRole("button", { name: "Invitar" }).click();
  await expect(
    early.getByText(`Invitación preparada para ${email.toLowerCase()}`),
  ).toBeVisible();
  expect(await findMails(email.toLowerCase(), "invitacion")).toHaveLength(1);
  await early.context().close();
});
