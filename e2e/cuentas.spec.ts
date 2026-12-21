import { expect } from "@playwright/test";
import {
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
