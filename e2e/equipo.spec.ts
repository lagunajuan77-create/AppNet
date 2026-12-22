import { execFile } from "node:child_process";
import { promisify } from "node:util";
import {
  expect,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  createBusiness,
  findMails,
  lastMailLink,
  newAddress,
  newPerson,
  setMembership,
  signUpAndEnter,
  test,
  type Person,
} from "./helpers";

const people = (page: Page) => page.getByRole("list", { name: "Personas" });
const pending = (page: Page) =>
  page.getByRole("list", { name: "Invitaciones" });
const accept = (page: Page) =>
  page.getByRole("button", { name: "Aceptar invitación" });
const unavailable = (page: Page) =>
  page.getByRole("heading", { name: "Invitación no disponible" });

async function newVisitor(browser: Browser) {
  const context = await browser.newContext({
    extraHTTPHeaders: { "x-forwarded-for": newAddress() },
  });
  return context.newPage();
}

/** Crea cuenta y negocio con equipo, y abre la pantalla de equipo. */
async function openTeam(page: Page, person: Person, business: string) {
  await signUpAndEnter(page, person);
  await createBusiness(page, business);
  const slug = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("link", { name: "Marca y ajustes" }).click();
  await page.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
  await page.getByRole("link", { name: "Equipo", exact: true }).click();
  await expect(page.getByRole("form", { name: "Invitar" })).toBeVisible();
  return slug;
}

async function submitInvitation(page: Page, email: string) {
  await page.getByLabel("Correo de la persona").fill(email);
  await page.getByRole("button", { name: "Invitar" }).click();
}

async function invite(page: Page, address: string) {
  const email = address.toLowerCase();
  const before = (await findMails(email, "invitacion")).length;
  await submitInvitation(page, address);
  await expect(page.getByRole("status")).toContainText(email);
  await expect
    .poll(async () => (await findMails(email, "invitacion")).length)
    .toBe(before + 1);
  return lastMailLink(email, "invitacion");
}

/** Copia la petición que haría un botón, sin dejar que llegue al servidor. */
async function captureAction(page: Page, button: Locator) {
  const captured = Promise.withResolvers<{
    url: string;
    headers: Record<string, string>;
    data: Buffer;
  }>();
  await page.route("**/*", async (route) => {
    const request = route.request();
    if (request.method() !== "POST") return route.continue();
    const {
      accept,
      "content-type": type,
      "next-action": action,
    } = request.headers();
    captured.resolve({
      url: request.url(),
      headers: {
        accept,
        "content-type": type,
        "next-action": action,
        origin: new URL(request.url()).origin,
      },
      data: request.postDataBuffer()!,
    });
    await route.abort();
  });
  await button.click();
  const action = await captured.promise;
  await page.unroute("**/*");
  expect(action.headers["next-action"]).toBeTruthy();
  return action;
}

const replay = (
  page: Page,
  { url, ...options }: Awaited<ReturnType<typeof captureAction>>,
) => page.request.post(url, { ...options, maxRedirects: 0 });

test("invitar a alguien sin cuenta, que solo puede ver, y quitarlo después", async ({
  page,
  browser,
}) => {
  const slug = await openTeam(page, newPerson("Rosa"), "Limpiezas Rosa");
  const guest = newPerson("Tomás");
  const link = await invite(page, guest.email);
  await expect(pending(page)).toContainText(guest.email);

  // Crea la cuenta desde la invitación y vuelve a ella, no a crear un negocio.
  const visitor = await newVisitor(browser);
  await visitor.goto(link);
  await expect(
    visitor.getByRole("heading", { name: "Te han invitado a Limpiezas Rosa" }),
  ).toBeVisible();
  await expect(accept(visitor)).toHaveCount(0);
  await visitor.getByRole("link", { name: "Crear cuenta" }).click();
  await visitor.getByLabel("Tu nombre").fill(guest.name);
  await visitor.getByLabel("Correo").fill(guest.email);
  await visitor.getByLabel("Contraseña").fill(guest.password);
  await visitor.getByRole("button", { name: "Crear cuenta" }).click();
  await expect(visitor.getByRole("status")).toContainText("Revisa tu correo");
  await visitor.goto(await lastMailLink(guest.email, "verificacion"));
  await expect(visitor.getByRole("status")).toContainText("Correo confirmado");
  await visitor.getByLabel("Correo").fill(guest.email);
  await visitor.getByLabel("Contraseña").fill(guest.password);
  await visitor.getByRole("button", { name: "Entrar" }).click();
  await expect(visitor).toHaveURL(link);
  await accept(visitor).click();

  // Ve el negocio, pero nada de lo que solo puede cambiar el propietario.
  await expect(visitor).toHaveURL(`/panel/${slug}`);
  await expect(visitor.getByText("Miembro", { exact: true })).toBeVisible();
  const nav = visitor.getByRole("navigation", { name: "Negocio" });
  await expect(nav.getByRole("link")).toHaveText(["Inicio", "Mis negocios"]);
  const status = async (path: string) =>
    (await visitor.request.get(path, { maxRedirects: 0 })).status();
  expect(await status(`/panel/${slug}`)).toBe(200);
  expect(await status(`/panel/${slug}/ajustes`)).toBe(404);
  expect(await status(`/panel/${slug}/equipo`)).toBe(404);

  // El enlace ya no sirve otra vez.
  await visitor.goto(link);
  await expect(unavailable(visitor)).toBeVisible();

  await page.reload();
  await expect(people(page).getByRole("listitem")).toHaveCount(2);
  await expect(pending(page)).toHaveCount(0);
  await submitInvitation(page, guest.email);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "ya está en tu equipo",
  );

  // El propietario no se puede quitar; al miembro sí, y pierde el acceso.
  await expect(page.getByText("Quitar", { exact: true })).toHaveCount(1);
  await page.getByText("Quitar", { exact: true }).click();
  await page.getByRole("button", { name: "Sí, quitar" }).click();
  await expect(people(page).getByRole("listitem")).toHaveCount(1);
  expect(await status(`/panel/${slug}`)).toBe(404);
  await visitor.context().close();
});

test("rechaza invitaciones ajenas, revocadas, sustituidas, caducadas o falsas", async ({
  page,
  browser,
}) => {
  await openTeam(page, newPerson("Vera"), "Limpiezas Vera");
  const guest = newPerson("Hugo");
  const guestPage = await newVisitor(browser);
  await signUpAndEnter(guestPage, guest);
  const other = await newVisitor(browser);
  await signUpAndEnter(other, newPerson("Leo"));

  // Otra cuenta no puede aceptarla, ni copiando la petición de la invitada.
  // Las mayúsculas del correo no importan.
  const first = await invite(page, guest.email.toUpperCase());
  await other.goto(first);
  await expect(other.getByRole("main").getByRole("alert")).toContainText(
    "es para otro correo",
  );
  await expect(accept(other)).toHaveCount(0);
  await guestPage.goto(first);
  const request = await captureAction(guestPage, accept(guestPage));
  await replay(other, request);
  await other.goto("/panel");
  await expect(other).toHaveURL("/crear-negocio");

  // Invitar otra vez anula el enlace anterior.
  const second = await invite(page, guest.email);
  await expect(pending(page).getByRole("listitem")).toHaveCount(1);
  await guestPage.goto(first);
  await expect(unavailable(guestPage)).toBeVisible();

  // Revocada con la página de aceptar ya abierta.
  await guestPage.goto(second);
  await expect(accept(guestPage)).toBeVisible();
  await page.getByRole("button", { name: "Revocar" }).click();
  await expect(pending(page)).toHaveCount(0);
  await accept(guestPage).click();
  await expect(unavailable(guestPage)).toBeVisible();

  // Caducada con la página de aceptar ya abierta.
  await guestPage.goto(await invite(page, guest.email));
  await expect(accept(guestPage)).toBeVisible();
  await promisify(execFile)(process.execPath, [
    "e2e/expire-invitation.ts",
    guest.email,
  ]);
  await accept(guestPage).click();
  await expect(unavailable(guestPage)).toBeVisible();

  for (const token of ["x", "a".repeat(43), "%00"]) {
    await guestPage.goto(`/invitacion/${token}`);
    await expect(unavailable(guestPage)).toBeVisible();
  }
  await guestPage.goto("/panel");
  await expect(guestPage).toHaveURL("/crear-negocio");
  await guestPage.context().close();
  await other.context().close();
});

test("nadie ajeno gestiona el equipo de otro negocio", async ({
  page,
  browser,
}) => {
  const owner = newPerson("Alba");
  const slug = await openTeam(page, owner, "Limpiezas Alba");
  const member = newPerson("Marcos");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const invited = newPerson("Sara").email;
  await invite(page, invited);
  await page.reload();

  const outsider = await newVisitor(browser);
  await openTeam(outsider, newPerson("Nico"), "Limpiezas Nico");

  // Las mismas peticiones, con la sesión de un miembro y la de otro propietario.
  const revoke = await captureAction(
    page,
    page.getByRole("button", { name: "Revocar" }),
  );
  await page.reload();
  await page.getByText("Quitar", { exact: true }).click();
  const remove = await captureAction(
    page,
    page.getByRole("button", { name: "Sí, quitar" }),
  );
  await page.reload();
  const intruder = newPerson("Intruso").email;
  await page.getByLabel("Correo de la persona").fill(intruder);
  const add = await captureAction(
    page,
    page.getByRole("button", { name: "Invitar" }),
  );
  for (const visitor of [memberPage, outsider]) {
    expect((await visitor.request.get(`/panel/${slug}/equipo`)).status()).toBe(
      404,
    );
    for (const action of [revoke, remove, add]) await replay(visitor, action);
  }

  // Tampoco sirve cambiar la dirección por la del negocio propio.
  const ownSlug = new URL(outsider.url()).pathname.split("/")[2];
  for (const action of [revoke, remove]) {
    await replay(outsider, {
      ...action,
      url: action.url.replace(slug, ownSlug),
      data: Buffer.from(
        action.data.toString("latin1").replaceAll(slug, ownSlug),
        "latin1",
      ),
    });
  }

  await page.reload();
  await expect(people(page).getByRole("listitem")).toHaveCount(2);
  await expect(pending(page).getByRole("listitem")).toHaveCount(1);
  await expect(pending(page)).toContainText(invited);
  expect(await findMails(intruder, "invitacion")).toHaveLength(0);

  // Control: con la sesión del propietario, esas peticiones sí funcionan.
  for (const action of [revoke, remove]) await replay(page, action);
  await page.reload();
  await expect(people(page).getByRole("listitem")).toHaveCount(1);
  await expect(pending(page)).toHaveCount(0);

  // Quien deja de ser propietario tampoco puede invitar desde una página abierta.
  await setMembership(slug, owner, "MEMBER");
  await submitInvitation(page, intruder);
  await expect(page.getByRole("form", { name: "Invitar" })).toHaveCount(0);
  expect(await findMails(intruder, "invitacion")).toHaveLength(0);
  await memberPage.context().close();
  await outsider.context().close();
});

test("solo se invita con equipo y hasta 20 personas a la vez", async ({
  page,
}) => {
  await signUpAndEnter(page, newPerson("Lola"));
  await createBusiness(page, "Limpiezas Lola");
  const home = page.url();
  await page.getByRole("link", { name: "Equipo", exact: true }).click();
  await expect(page.getByText("Ahora trabajas por tu cuenta")).toBeVisible();
  await expect(page.getByRole("form", { name: "Invitar" })).toHaveCount(0);

  await page.goto(`${home}/ajustes`);
  await page.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
  await page.goto(`${home}/equipo`);
  for (let index = 0; index < 20; index += 1) {
    const { email } = newPerson("Invitada");
    await submitInvitation(page, email);
    await expect(page.getByRole("status")).toContainText(email);
  }
  await submitInvitation(page, newPerson("Una más").email);
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "demasiadas invitaciones",
  );
  await expect(pending(page).getByRole("listitem")).toHaveCount(20);
});
