import { expect } from "@playwright/test";
import {
  createBusiness,
  findMails,
  lastMailLink,
  newPerson,
  signIn,
  signUp,
  signUpAndEnter,
  test,
} from "./helpers";

test("crear cuenta, confirmar el correo, entrar y salir", async ({ page }) => {
  const person = newPerson("Ana");
  await signUp(page, person);

  await signIn(page, person);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Falta confirmar tu correo",
  );

  await page.goto(await lastMailLink(person.email, "verificacion"));
  await expect(page.getByRole("status")).toContainText("Correo confirmado");
  await signIn(page, person);
  await expect(page).toHaveURL("/crear-negocio");

  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");
  await page.goto("/panel");
  await expect(page).toHaveURL("/entrar");
});

test("salir funciona aunque la página no haya terminado de cargar", async ({
  page,
  browser,
}) => {
  await signUpAndEnter(page, newPerson("Olga"));

  // Sin JavaScript, el botón se comporta como antes de activarse la página.
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const early = await context.newPage();
  await early.goto("/crear-negocio");
  await early.getByRole("button", { name: "Salir" }).click();
  await expect(early).toHaveURL("/entrar");
  await context.close();

  // La sesión se cierra en el servidor, no solo en ese navegador.
  await page.goto("/panel");
  await expect(page).toHaveURL("/entrar");
});

test("después de salir, volver atrás no enseña el negocio", async ({ page }) => {
  await signUpAndEnter(page, newPerson("Iris"));
  await createBusiness(page, "Limpiezas Iris");
  await page.getByRole("link", { name: "Marca y ajustes" }).click();
  await expect(page.getByLabel("Nombre del negocio")).toBeVisible();
  await page.getByRole("button", { name: "Salir" }).click();
  await expect(page).toHaveURL("/entrar");

  await page.goBack();
  await expect(page).toHaveURL("/entrar");
  await expect(page.getByText("Limpiezas Iris")).toHaveCount(0);
});

test("un enlace de confirmación falso no sirve", async ({ page }) => {
  await page.goto(
    "/api/auth/verify-email?token=falso&callbackURL=%2Fentrar%3Fverificado%3D1",
  );
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "no es válido o ha caducado",
  );
  await expect(page.getByRole("status")).toHaveCount(0);
});

test("recuperar la contraseña cierra las sesiones y el enlace se usa una vez", async ({
  page,
  browser,
}) => {
  const person = newPerson("Bea");
  await signUpAndEnter(page, person);

  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await otherPage.goto("/recuperar");
  await otherPage.getByLabel("Correo").fill(person.email);
  await otherPage.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(otherPage.getByRole("status")).toContainText("Si existe una cuenta");

  const link = await lastMailLink(person.email, "recuperacion");
  const newPassword = `nueva-${person.password}`;
  await otherPage.goto(link);
  await otherPage.getByLabel("Contraseña nueva").fill(newPassword);
  await otherPage.getByRole("button", { name: "Cambiar contraseña" }).click();
  await expect(otherPage.getByRole("status")).toContainText("Contraseña cambiada");

  // La sesión que ya estaba abierta deja de servir.
  await page.goto("/panel");
  await expect(page).toHaveURL("/entrar");

  await signIn(otherPage, person);
  await expect(otherPage.getByRole("main").getByRole("alert")).toContainText(
    "no son correctos",
  );
  await signIn(otherPage, { ...person, password: newPassword });
  await expect(otherPage).toHaveURL("/crear-negocio");

  await otherPage.goto(link);
  await expect(otherPage.getByRole("main").getByRole("alert")).toContainText(
    "no es válido o ha caducado",
  );
  await other.close();
});

test("recuperar no revela si un correo tiene cuenta", async ({ page }) => {
  const { email } = newPerson("Nadie");
  await page.goto("/recuperar");
  await page.getByLabel("Correo").fill(email);
  await page.getByRole("button", { name: "Enviar enlace" }).click();
  await expect(page.getByRole("status")).toContainText("Si existe una cuenta");
  expect(await findMails(email, "recuperacion")).toHaveLength(0);
});

test("limita los intentos de entrar", async ({ page }) => {
  const person = newPerson("Intentos");
  const alert = page.getByRole("main").getByRole("alert");
  for (let attempt = 0; attempt < 3; attempt++) {
    await signIn(page, person);
    await expect(alert).toContainText("no son correctos");
  }
  await signIn(page, person);
  await expect(alert).toContainText("Demasiados intentos");
});
