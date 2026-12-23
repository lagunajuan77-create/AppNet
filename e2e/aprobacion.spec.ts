import {
  expect,
  type Browser,
  type Locator,
  type Page,
} from "@playwright/test";
import { isTime, toInstant } from "../src/modules/bookings/local-date";
import { parsePrice } from "../src/modules/finance/money";
import { whatsappLink } from "../src/modules/messaging/whatsapp";
import {
  captureAction,
  newPerson,
  newVisitor,
  replay,
  setMembership,
  signUpAndEnter,
  test,
} from "./helpers";
import {
  change,
  dot,
  fillRequest,
  inDays,
  publishBusiness,
  readBookings,
  received,
  send,
  withBrokenPayment,
} from "./booking-helpers";

const approval = (page: Page) => page.getByRole("form", { name: "Aprobar" });
const approve = (page: Page) =>
  approval(page).getByRole("button", { name: "Aprobar" });
const approved = (page: Page) =>
  page.getByRole("heading", { name: "Visita aprobada" });
const alert = (page: Page) => page.getByRole("main").getByRole("alert");
const nothing = { customers: [], appointments: [], payments: [] };

/** Un cliente envía una solicitud para dentro de siete días a las 09:30. */
async function sendRequest(
  browser: Browser,
  slug: string,
  name: string,
  phone?: string,
) {
  const client = await newVisitor(browser);
  await fillRequest(client, slug, name);
  if (phone) await client.getByLabel("Teléfono").fill(phone);
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();
}

async function openRequest(page: Page, slug: string, name: string) {
  await page.goto(`/panel/${slug}/solicitudes`);
  await page
    .getByRole("link", { name: `Revisar la solicitud de ${name}` })
    .click();
  await expect(approval(page)).toBeVisible();
}

/** Rellena lo que falta; la fecha y la hora ya vienen de la solicitud. */
async function fillApproval(page: Page, price = "45,50") {
  await approval(page).getByLabel("Duración").selectOption("120");
  await approval(page).getByLabel("Precio").fill(price);
  await approval(page).getByLabel("Pago").selectOption("CASH");
}

/** Pulsa aprobar y espera a que se pinte la respuesta, no la anterior. */
async function approveAndFail(page: Page, message: string) {
  const answer = page.waitForResponse(
    (response) => response.request().method() === "POST",
  );
  await approve(page).click();
  await (await answer).finished();
  await expect(approve(page)).toBeEnabled();
  await expect(alert(page)).toContainText(message);
}

/** El enlace lleva el teléfono con prefijo y el mismo texto que se ve. */
async function expectWhatsApp(page: Page, phone: string) {
  const link = page.getByRole("link", { name: "Enviar por WhatsApp" });
  const url = new URL((await link.getAttribute("href"))!);
  expect(url.origin + url.pathname).toBe(`https://wa.me/${phone}`);
  expect(url.searchParams.get("text")).toBe(
    await page.getByLabel("Texto para el cliente").inputValue(),
  );
}

async function useTeam(page: Page, slug: string) {
  await page.goto(`/panel/${slug}/ajustes`);
  await page.getByLabel("¿Cómo trabajas?").selectOption("TEAM");
  await page.getByRole("button", { name: "Guardar ajustes" }).click();
  await expect(page.getByText("Ajustes guardados.")).toBeVisible();
}

/** Prepara la petición que haría el botón, sin las ayudas del navegador. */
async function capture(page: Page, button: Locator) {
  await page.locator("form").evaluateAll((forms) => {
    for (const form of forms) (form as HTMLFormElement).noValidate = true;
  });
  return captureAction(page, button);
}

test("aprobar crea una cita, un pago pendiente y la ficha del cliente", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Aprueba");
  await sendRequest(browser, slug, "Lucía Gómez");
  expect(await readBookings(slug)).toEqual(nothing);
  await openRequest(page, slug, "Lucía Gómez");
  await expect(dot(page)).toBeVisible();

  // Sin las ayudas del navegador, el servidor exige cada dato.
  const submit = async (message: string) => {
    await approval(page).evaluate((form) => {
      (form as HTMLFormElement).noValidate = true;
    });
    await approveAndFail(page, message);
  };
  await submit("Elige la duración");
  await approval(page).getByLabel("Duración").selectOption("120");
  await submit("precio válido");
  for (const price of ["0", "-5", "abc", "12,345"]) {
    await approval(page).getByLabel("Precio").fill(price);
    await submit("precio válido");
    await expect(approval(page).getByLabel("Precio")).toHaveValue(price);
  }
  await approval(page).getByLabel("Precio").fill("45,50");
  await submit("cómo te pagará");
  await approval(page).getByLabel("Pago").selectOption("CARD");
  await approval(page).getByLabel("Fecha").fill(inDays(-2));
  await submit("fecha y una hora futuras");
  await expect(approval(page).getByLabel("Duración")).toHaveValue("120");
  expect(await readBookings(slug)).toEqual(nothing);

  await approval(page).getByLabel("Fecha").fill(inDays(8));
  await approve(page).click();
  await expect(approved(page)).toBeVisible();
  await expect(dot(page)).toHaveCount(0);
  const text = page.getByLabel("Texto para el cliente");
  await expect(text).toHaveValue(/Lucía Gómez.*confirmada/);
  await expect(text).toHaveValue(/a las 09:30/);
  await expect(text).toHaveValue(/Duración: 2 h/);
  await expect(text).toHaveValue(/45,50\s€, con tarjeta/);
  await expectWhatsApp(page, "34600111222");

  const data = await readBookings(slug);
  expect(data.customers).toEqual([{ name: "Lucía Gómez" }]);
  expect(data.payments).toEqual([
    { amountCents: 4550, method: "CARD", status: "PENDING" },
  ]);
  expect(data.appointments).toEqual([
    {
      startsAt: toInstant(`${inDays(8)}T09:30`, "Europe/Madrid")!.toISOString(),
      durationMinutes: 120,
      assignee: { name: "Titular" },
      customer: { name: "Lucía Gómez" },
    },
  ]);
});

test("reconoce al mismo cliente por su teléfono, solo en ese negocio", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Fichas");
  const other = await newVisitor(browser);
  const otherSlug = await publishBusiness(other, "Limpiezas Vecinas");
  await sendRequest(browser, slug, "Ana Uno", "600 333 444");
  await sendRequest(browser, slug, "Ana Dos", "+34 600-333-444");
  await sendRequest(browser, otherSlug, "Ana Tres", "600333444");

  await openRequest(page, slug, "Ana Uno");
  await expect(page.getByText("ya es de un cliente tuyo")).toHaveCount(0);
  await fillApproval(page);
  await approve(page).click();
  await expect(approved(page)).toBeVisible();

  await openRequest(page, slug, "Ana Dos");
  await expect(
    page.getByText("ya es de un cliente tuyo, Ana Uno"),
  ).toBeVisible();
  await approval(page).getByLabel("Fecha").fill(inDays(9));
  await fillApproval(page);
  await approve(page).click();
  await expect(approved(page)).toBeVisible();

  await openRequest(other, otherSlug, "Ana Tres");
  await expect(other.getByText("ya es de un cliente tuyo")).toHaveCount(0);
  await fillApproval(other);
  await approve(other).click();
  await expect(approved(other)).toBeVisible();

  const data = await readBookings(slug);
  expect(data.customers).toEqual([{ name: "Ana Uno" }]);
  expect(data.appointments).toHaveLength(2);
  expect((await readBookings(otherSlug)).customers).toEqual([
    { name: "Ana Tres" },
  ]);
  await other.context().close();
});

test("en modo individual, un conflicto no crea nada y se puede corregir", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Solo");
  await sendRequest(browser, slug, "Primera", "600000001");
  await sendRequest(browser, slug, "Segunda", "600000002");
  await openRequest(page, slug, "Primera");
  await fillApproval(page);
  await approve(page).click();
  await expect(approved(page)).toBeVisible();

  // De 09:30 a 11:30 está ocupado: ni al empezar, ni al acabar.
  await openRequest(page, slug, "Segunda");
  await fillApproval(page);
  for (const time of ["09:30", "08:00", "11:00"]) {
    await approval(page).getByLabel("Hora").fill(time);
    await approveAndFail(page, "visita de Primera");
    await expect(alert(page)).toContainText("a las 09:30 hasta las 11:30");
    await expect(approval(page).getByLabel("Hora")).toHaveValue(time);
    await expect(approval(page).getByLabel("Precio")).toHaveValue("45,50");
  }
  const before = await readBookings(slug);
  expect(before.appointments).toHaveLength(1);
  expect(before.payments).toHaveLength(1);
  expect(before.customers).toEqual([{ name: "Primera" }]);
  await expect(dot(page)).toBeVisible();

  // Una visita puede empezar justo cuando termina la otra.
  await approval(page).getByLabel("Hora").fill("11:30");
  await approve(page).click();
  await expect(approved(page)).toBeVisible();
  expect((await readBookings(slug)).payments).toHaveLength(2);
});

test("en modo equipo, el conflicto es por persona y se comprueba al asignar", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Equipo");
  await useTeam(page, slug);
  const memberPage = await newVisitor(browser);
  const member = newPerson("Berta");
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  await memberPage.context().close();
  for (const [index, name] of ["Uno", "Dos", "Tres"].entries()) {
    await sendRequest(browser, slug, `Cliente ${name}`, `60000010${index}`);
  }

  // Berta y el propietario pueden trabajar a la misma hora.
  for (const [name, person] of [
    ["Cliente Uno", "Berta"],
    ["Cliente Dos", "Titular"],
  ]) {
    await openRequest(page, slug, name);
    await fillApproval(page);
    await approval(page)
      .getByLabel("Quién la hace")
      .selectOption({ label: person });
    await approve(page).click();
    await expect(approved(page)).toBeVisible();
  }

  // Berta no puede hacer dos a la vez; sin asignar, sí se aprueba.
  await openRequest(page, slug, "Cliente Tres");
  await fillApproval(page);
  const who = page.getByLabel("Quién la hace");
  await who.selectOption({ label: "Berta" });
  await approveAndFail(page, "visita de Cliente Uno");
  await who.selectOption({ label: "Sin asignar" });
  await approve(page).click();
  await expect(approved(page)).toBeVisible();

  await page.goto(`/panel/${slug}/solicitudes`);
  await page
    .getByRole("list", { name: "Visitas sin asignar" })
    .getByRole("link", { name: "Cliente Tres" })
    .click();
  await who.selectOption({ label: "Berta" });
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(alert(page)).toContainText("visita de Cliente Uno");

  // Al quitar a Berta, sus próximas visitas quedan sin asignar.
  await page.goto(`/panel/${slug}/equipo`);
  await page.getByText("Quitar", { exact: true }).click();
  await page.getByRole("button", { name: "Sí, quitar" }).click();
  await expect(page.getByText(member.email)).toHaveCount(0);
  await page.goto(`/panel/${slug}/solicitudes`);
  const unassigned = page.getByRole("list", { name: "Visitas sin asignar" });
  await expect(unassigned.getByRole("listitem")).toHaveCount(2);

  // Otro negocio no puede recibir la visita: solo su propia gente.
  await unassigned.getByRole("link", { name: "Cliente Uno" }).click();
  await expect(who.getByRole("option")).toHaveText(["Sin asignar", "Titular"]);
  await expect(approved(page)).toBeVisible();
  const { appointments } = await readBookings(slug);
  expect(
    appointments.map(({ assignee }) => assignee?.name ?? null).sort(),
  ).toEqual(["Titular", null, null]);
});

test("dos aprobaciones a la vez no duplican ni ocupan el mismo hueco", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Veloces");
  const actions = [];
  for (const [index, name] of ["Rápida A", "Rápida B"].entries()) {
    await sendRequest(browser, slug, name, `60000020${index}`);
    await openRequest(page, slug, name);
    await fillApproval(page);
    actions.push(await capture(page, approve(page)));
  }
  // Tres veces cada una, mezcladas: solo cabe una visita.
  await Promise.all(
    [...actions, ...actions, ...actions].map((action) => replay(page, action)),
  );
  let data = await readBookings(slug);
  expect(data.appointments).toHaveLength(1);
  expect(data.payments).toHaveLength(1);
  expect(data.customers).toHaveLength(1);
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(page.getByRole("link", { name: /^Revisar/ })).toHaveCount(1);

  // La ya aprobada no se vuelve a aprobar aunque pida otra hora.
  await Promise.all(
    actions.map((action) => replay(page, change(action, "09:30", "18:30"))),
  );
  data = await readBookings(slug);
  expect(data.appointments).toHaveLength(2);
  expect(data.payments).toHaveLength(2);
});

test("si el pago falla a mitad, no queda ni cita ni ficha", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Avería");
  await sendRequest(browser, slug, "Mala Suerte");
  await openRequest(page, slug, "Mala Suerte");
  await fillApproval(page, "987,65");
  const action = await capture(page, approve(page));
  await withBrokenPayment(98765, async () => {
    expect((await replay(page, action)).status()).toBe(500);
  });
  expect(await readBookings(slug)).toEqual(nothing);

  // Sigue pendiente y, sin la avería, se aprueba.
  await openRequest(page, slug, "Mala Suerte");
  await replay(page, action);
  expect((await readBookings(slug)).payments).toHaveLength(1);
});

test("rechazar no crea nada y una solicitud resuelta no cambia", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Rechaza");
  await sendRequest(browser, slug, "No Puede Ser");
  await openRequest(page, slug, "No Puede Ser");
  await fillApproval(page);
  const lateApproval = await capture(page, approve(page));
  await page.reload();
  await page.getByText("Rechazar", { exact: true }).click();
  await page.getByRole("button", { name: "Sí, rechazar" }).click();
  await expect(page.getByText("Rechazada", { exact: true })).toBeVisible();
  await expect(page.getByLabel("Texto para el cliente")).toHaveValue(
    /No Puede Ser[\s\S]*Sentimos no poder/,
  );
  await expectWhatsApp(page, "34600111222");
  await expect(approval(page)).toHaveCount(0);
  await expect(dot(page)).toHaveCount(0);

  expect(await (await replay(page, lateApproval)).text()).toContain(
    "ya está resuelta",
  );
  expect(await readBookings(slug)).toEqual(nothing);
  await page.goto(`/panel/${slug}/solicitudes`);
  await expect(
    page.getByRole("list", { name: "Últimas resueltas" }),
  ).toContainText("Rechazada");
});

test("solo el propietario aprueba, rechaza y asigna, y solo a su gente", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Cerradas");
  await useTeam(page, slug);
  const member = newPerson("Miembro");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  const otherSlug = await publishBusiness(outsider, "Limpiezas Ajenas");
  const anonymous = await newVisitor(browser);
  await sendRequest(browser, slug, "Datos Privados");
  await sendRequest(browser, otherSlug, "Cliente Ajeno");

  await openRequest(page, slug, "Datos Privados");
  const path = new URL(page.url()).pathname;
  const id = path.split("/").at(-1)!;
  await fillApproval(page);
  const approveIt = await capture(page, approve(page));
  await page.reload();
  await page.getByText("Rechazar", { exact: true }).click();
  const rejectIt = await capture(
    page,
    page.getByRole("button", { name: "Sí, rechazar" }),
  );
  const intruders = [memberPage, outsider, anonymous];
  for (const intruder of intruders) {
    const response = await intruder.request.get(path, { maxRedirects: 0 });
    expect(response.status()).not.toBe(200);
    expect(await response.text()).not.toContain("Datos Privados");
    await replay(intruder, approveIt);
    await replay(intruder, rejectIt);
  }
  // Tampoco desde el negocio propio de otra persona.
  await outsider.goto(`/panel/${otherSlug}/solicitudes`);
  expect(
    (
      await outsider.request.get(`/panel/${otherSlug}/solicitudes/${id}`)
    ).status(),
  ).toBe(404);
  await openRequest(outsider, otherSlug, "Cliente Ajeno");
  const otherId = new URL(outsider.url()).pathname.split("/").at(-1)!;
  await fillApproval(outsider);
  const theirs = await capture(outsider, approve(outsider));
  await replay(outsider, change(theirs, otherId, id));
  expect(await readBookings(slug)).toEqual(nothing);
  expect(await readBookings(otherSlug)).toEqual(nothing);

  // Un miembro que ya no está no puede recibir la visita.
  await page.reload();
  await fillApproval(page);
  await page.getByLabel("Quién la hace").selectOption({ label: member.name });
  await setMembership(slug, member, "NONE");
  await approveAndFail(page, "ya no está en tu equipo");
  expect(await readBookings(slug)).toEqual(nothing);

  // Control: las mismas peticiones sí valen para el propietario.
  await replay(page, approveIt);
  expect((await readBookings(slug)).appointments).toHaveLength(1);
  await page.reload();
  await page.getByLabel("Quién la hace").selectOption({ label: "Titular" });
  const assignIt = await capture(
    page,
    page.getByRole("button", { name: "Guardar" }),
  );
  for (const intruder of intruders) await replay(intruder, assignIt);
  expect((await readBookings(slug)).appointments[0].assignee).toBeNull();
  await replay(page, assignIt);
  expect((await readBookings(slug)).appointments[0].assignee).toEqual({
    name: "Titular",
  });
  for (const intruder of intruders) await intruder.context().close();
});

test("aprobar funciona aunque la página no haya terminado de cargar", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Pronto");
  await sendRequest(browser, slug, "Con Prisa");
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const early = await context.newPage();
  await openRequest(early, slug, "Con Prisa");
  await fillApproval(early);
  await approve(early).click();
  await expect(approved(early)).toBeVisible();
  await context.close();
});

test("solo ofrece el correo si el cliente lo indicó", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Correo");
  const mail = page.getByRole("link", { name: "Enviar por correo" });
  const { email } = newPerson("Cliente");
  const client = await newVisitor(browser);
  for (const [name, address] of [
    ["Sin Correo", ""],
    ["Con Correo", email],
  ]) {
    await fillRequest(client, slug, name);
    await client.getByLabel("Correo").fill(address);
    await send(client).click();
    await expect(received(client)).toBeVisible();
    await openRequest(page, slug, name);
    await page.getByText("Rechazar", { exact: true }).click();
    await page.getByRole("button", { name: "Sí, rechazar" }).click();
    const text = page.getByLabel("Texto para el cliente");
    await expect(text).toBeVisible();
    if (!address) {
      await expect(mail).toHaveCount(0);
      continue;
    }
    await expect(page.getByText(email, { exact: true })).toBeVisible();
    const url = new URL((await mail.getAttribute("href"))!);
    expect(url.protocol + url.pathname).toBe(`mailto:${email}`);
    expect(url.searchParams.get("subject")).toBe(
      "Tu solicitud a Limpiezas Correo",
    );
    expect(url.searchParams.get("body")!.replaceAll("\r\n", "\n")).toBe(
      await text.inputValue(),
    );
  }
  await client.context().close();
});

test("solo ofrece WhatsApp si el teléfono está completo", () => {
  expect(whatsappLink("34600111222", "Hola, ¿qué tal?\nA & B")).toBe(
    "https://wa.me/34600111222?text=Hola%2C%20%C2%BFqu%C3%A9%20tal%3F%0AA%20%26%20B",
  );
  for (const phone of ["", "123456", "0600111222"]) {
    expect(whatsappLink(phone, "Hola")).toBeNull();
  }
});

test("convierte bien las horas del negocio y los precios", () => {
  const instant = (local: string) =>
    toInstant(local, "Europe/Madrid")?.toISOString() ?? null;
  expect(instant("2027-01-15T10:00")).toBe("2027-01-15T09:00:00.000Z");
  expect(instant("2027-07-15T10:00")).toBe("2027-07-15T08:00:00.000Z");
  // El 28 de marzo de 2027 no hay 02:30; el 31 de octubre pasa dos veces.
  expect(instant("2027-03-28T02:30")).toBeNull();
  expect(instant("2027-03-28T03:00")).toBe("2027-03-28T01:00:00.000Z");
  expect(instant("2027-10-31T02:30")).toBe("2027-10-31T00:30:00.000Z");
  expect(isTime("24:00")).toBe(false);

  expect(["45", "45,5", "45.50", "0,01"].map(parsePrice)).toEqual([
    4500, 4550, 4550, 1,
  ]);
  for (const price of ["", "0", "0,00", "1.250", "-1", "1e3", "123456"]) {
    expect(parsePrice(price)).toBeNull();
  }
});
