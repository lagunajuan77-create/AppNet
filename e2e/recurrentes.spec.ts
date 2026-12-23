import { expect, type Browser, type Page } from "@playwright/test";
import { toInstant } from "../src/modules/bookings/local-date";
import type { Frequency } from "../src/modules/bookings/options";
import {
  addMonths,
  firstVisit,
  isRule,
  seriesDates,
} from "../src/modules/bookings/recurrence";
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
  alert,
  approval,
  approve,
  approveAndFail,
  capture,
  change,
  dot,
  fillApproval,
  fillRequest,
  inDays,
  nothing,
  openRequest,
  publishBusiness,
  readBookings,
  readSeriesVisits,
  received,
  send,
  sendRequest,
  useTeam,
  withBrokenPayment,
} from "./booking-helpers";

const DAY = 24 * 60 * 60 * 1000;
const addDays = (date: string, days: number) =>
  new Date(Date.parse(date) + days * DAY).toISOString().slice(0, 10);
/** 1 = lunes. */
const weekday = (date: string) => new Date(date).getUTCDay() || 7;

const mode = (page: Page, name: string) => page.getByRole("radio", { name });
const frequency = (page: Page) => page.getByLabel("¿Cada cuánto?");
const daysOf = (page: Page, value: Frequency) =>
  page.locator(`[name="days-${value}"]`);
const until = (page: Page) => page.getByLabel("Repetir hasta");
const approvedSeries = (page: Page, count: number) =>
  page.getByRole("heading", { name: `Visitas aprobadas: ${count}` });
const planned = (page: Page) =>
  approval(page).getByRole("list").getByRole("listitem");

async function pickDays(page: Page, value: Frequency, days: number[]) {
  if (value !== "DAILY") {
    await daysOf(page, value).selectOption(String(days[0]));
    return;
  }
  for (const box of await daysOf(page, value).all()) {
    await box.setChecked(days.includes(Number(await box.inputValue())));
  }
}

/** Pide una serie desde dentro de siete días a las 09:30, ese mismo día. */
async function sendSeries(
  browser: Browser,
  slug: string,
  name: string,
  {
    every = "WEEKLY" as Frequency,
    days = [weekday(inDays(7))],
    end = inDays(28),
    phone = "600 111 222",
  } = {},
) {
  const client = await newVisitor(browser);
  await fillRequest(client, slug, name);
  await client.getByLabel("Teléfono").fill(phone);
  await mode(client, "Recurrente").check();
  await frequency(client).selectOption(every);
  await pickDays(client, every, days);
  await until(client).fill(end);
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();
}

const startOf = (date: string, time = "09:30") =>
  toInstant(`${date}T${time}`, "Europe/Madrid")!.toISOString();

test("calcula las fechas de cada frecuencia", () => {
  const dates = (value: Frequency, days: number[], from: string, end: string) =>
    seriesDates({ frequency: value, days }, from, end);
  // El 4 de enero de 2027 es lunes. La final cuenta si coincide.
  expect(dates("DAILY", [1, 3, 5], "2027-01-05", "2027-01-13")).toEqual([
    "2027-01-06",
    "2027-01-08",
    "2027-01-11",
    "2027-01-13",
  ]);
  expect(dates("WEEKLY", [1], "2027-01-04", "2027-01-18")).toEqual([
    "2027-01-04",
    "2027-01-11",
    "2027-01-18",
  ]);
  expect(dates("WEEKLY", [1], "2027-01-04", "2027-01-17")).toHaveLength(2);
  // Empieza el primer día elegido, no antes; el domingo es el 7.
  expect(dates("WEEKLY", [7], "2027-01-04", "2027-01-17")).toEqual([
    "2027-01-10",
    "2027-01-17",
  ]);
  expect(dates("BIWEEKLY", [6], "2027-02-18", "2027-03-31")).toEqual([
    "2027-02-20",
    "2027-03-06",
    "2027-03-20",
  ]);
  // Los meses cortos usan su último día y después se vuelve al original.
  expect(dates("MONTHLY", [31], "2027-01-31", "2027-05-31")).toEqual([
    "2027-01-31",
    "2027-02-28",
    "2027-03-31",
    "2027-04-30",
    "2027-05-31",
  ]);
  expect(dates("MONTHLY", [30], "2027-12-31", "2028-03-29")).toEqual([
    "2028-01-30",
    "2028-02-29",
  ]);
  expect(dates("MONTHLY", [15], "2027-01-15", "2028-01-15")).toHaveLength(13);
  expect(
    dates("DAILY", [1, 2, 3, 4, 5, 6, 7], "2027-01-15", "2028-01-15"),
  ).toHaveLength(366);

  // Como mucho, doce meses desde la primera visita, no desde la petición.
  expect(firstVisit({ frequency: "MONTHLY", days: [10] }, "2027-01-15")).toBe(
    "2027-02-10",
  );
  expect(dates("MONTHLY", [10], "2027-01-15", "2028-02-10")).toHaveLength(13);
  expect(dates("MONTHLY", [10], "2027-01-15", "2028-02-11")).toEqual([]);
  expect(dates("MONTHLY", [10], "2027-01-15", "2027-02-09")).toEqual([]);
  expect(dates("MONTHLY", [10], "", "2027-02-09")).toEqual([]);

  const valid = (value: Frequency, days: number[]) =>
    isRule({ frequency: value, days });
  expect(valid("DAILY", [1, 7])).toBe(true);
  expect(valid("MONTHLY", [31])).toBe(true);
  for (const [value, days] of [
    ["DAILY", []],
    ["DAILY", [1, 1]],
    ["DAILY", [8]],
    ["WEEKLY", [1, 2]],
    ["WEEKLY", [0]],
    ["BIWEEKLY", [NaN]],
    ["MONTHLY", [32]],
    ["MONTHLY", []],
  ] as [Frequency, number[]][]) {
    expect(valid(value, days)).toBe(false);
  }
});

test("el cliente elige puntual o recurrente y sus días", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Elige");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Tres Días");
  // Puntual no pregunta nada más; cada frecuencia enseña solo sus días.
  await expect(mode(client, "Puntual")).toBeChecked();
  await expect(frequency(client)).toBeHidden();
  await expect(until(client)).toBeHidden();
  await mode(client, "Recurrente").check();
  await expect(until(client)).toBeVisible();
  const all = ["DAILY", "WEEKLY", "BIWEEKLY", "MONTHLY"] as const;
  for (const value of all) {
    await frequency(client).selectOption(value);
    for (const other of all) {
      const field = daysOf(client, other).first();
      if (other === value) await expect(field).toBeVisible();
      else await expect(field).toBeHidden();
    }
  }
  await frequency(client).selectOption("DAILY");
  await pickDays(client, "DAILY", [1, 3, 6]);
  await until(client).fill(inDays(30));
  await send(client).click();
  await expect(received(client)).toBeVisible();

  await fillRequest(client, slug, "Fin De Mes");
  await mode(client, "Recurrente").check();
  await frequency(client).selectOption("MONTHLY");
  await pickDays(client, "MONTHLY", [31]);
  await until(client).fill(inDays(100));
  await send(client).click();
  await expect(received(client)).toBeVisible();

  // Si al final elige puntual, lo demás no cuenta.
  await fillRequest(client, slug, "Cambia De Idea");
  await mode(client, "Recurrente").check();
  await frequency(client).selectOption("WEEKLY");
  await mode(client, "Puntual").check();
  await send(client).click();
  await expect(received(client)).toBeVisible();

  await page.goto(`/panel/${slug}/solicitudes`);
  const item = (name: string) =>
    page
      .getByRole("list", { name: "Solicitudes pendientes" })
      .getByRole("listitem")
      .filter({ hasText: name });
  await expect(item("Tres Días")).toContainText(
    "los lunes, miércoles y sábados",
  );
  await expect(item("Fin De Mes")).toContainText("cada mes, el día 31");
  await expect(item("Cambia De Idea")).not.toContainText("Se repite");
  await client.context().close();
});

test("el servidor comprueba los días y la fecha final", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Repite");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Cada Quincena");
  await mode(client, "Recurrente").check();
  const submit = async (message: string) => {
    await client.locator("form").evaluate((form) => {
      (form as HTMLFormElement).noValidate = true;
    });
    const answer = client.waitForResponse(
      (response) => response.request().method() === "POST",
    );
    await send(client).click();
    await (await answer).finished();
    await expect(send(client)).toBeEnabled();
    await expect(alert(client)).toContainText(message);
    await expect(mode(client, "Recurrente")).toBeChecked();
  };
  await submit("cada cuánto se repite");
  await frequency(client).selectOption("DAILY");
  await submit("qué días se repite");
  await frequency(client).selectOption("BIWEEKLY");
  await submit("qué días se repite");
  const day = weekday(inDays(9));
  await pickDays(client, "BIWEEKLY", [day]);
  await submit("hasta qué fecha se repite");
  const limit = addMonths(inDays(9), 12);
  for (const end of [inDays(8), addDays(limit, 1)]) {
    await until(client).fill(end);
    await submit("entre la primera limpieza y 12 meses");
    await expect(until(client)).toHaveValue(end);
    await expect(frequency(client)).toHaveValue("BIWEEKLY");
    await expect(daysOf(client, "BIWEEKLY")).toHaveValue(String(day));
  }
  await until(client).fill(limit);
  const action = await captureAction(client, send(client));
  const forged = change(action, "\r\nBIWEEKLY", "\r\nEVERYDAY");
  expect(await (await replay(client, forged)).text()).toContain('"error"');
  expect(await (await replay(client, action)).text()).toContain('"sent":true');
  // Repetirla no la duplica.
  expect(await (await replay(client, action)).text()).toContain('"sent":true');

  await page.goto(`/panel/${slug}/solicitudes`);
  const list = page.getByRole("list", { name: "Solicitudes pendientes" });
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await expect(list).toContainText("cada dos semanas, el");
  expect(await readBookings(slug)).toEqual(nothing);
  await client.context().close();
});

test("aprobar crea todas las visitas de un año con la misma hora local", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Anuales");
  const end = addMonths(inDays(7), 12);
  const count = (Date.parse(end) - Date.parse(inDays(7))) / DAY + 1;
  const days = [1, 2, 3, 4, 5, 6, 7];
  await sendSeries(browser, slug, "Todo El Año", { every: "DAILY", days, end });
  await openRequest(page, slug, "Todo El Año");

  // Todas las fechas se ven antes de aprobar y siguen a los cambios.
  await expect(planned(page)).toHaveCount(count);
  await until(page).fill(inDays(20));
  await expect(planned(page)).toHaveCount(14);
  await pickDays(page, "DAILY", [2, 4]);
  await expect(planned(page)).toHaveCount(4);
  await pickDays(page, "DAILY", days);
  await until(page).fill(inDays(1));
  await expect(planned(page)).toHaveCount(0);
  await fillApproval(page);
  await approval(page).evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  await approveAndFail(page, "entre la primera visita y 12 meses");
  expect(await readBookings(slug)).toEqual(nothing);

  await until(page).fill(end);
  await expect(planned(page)).toHaveCount(count);
  await approve(page).click();
  await expect(approvedSeries(page, count)).toBeVisible();
  await expect(dot(page)).toHaveCount(0);
  await expect(
    page
      .getByRole("list", { name: "Visitas de la serie" })
      .getByRole("listitem"),
  ).toHaveCount(count);
  const text = page.getByLabel("Texto para el cliente");
  await expect(text).toHaveValue(
    new RegExp(`Se repite: todos los días \\(visitas: ${count}\\)`),
  );
  await expect(text).toHaveValue(/Primera visita: .* a las 09:30/);
  await expect(text).toHaveValue(/Última visita: .* a las 09:30/);
  await expect(text).toHaveValue(/Precio por visita: 45,50\s€, en efectivo/);

  // Un año cruza los dos cambios de hora: siempre a las 09:30.
  const data = await readBookings(slug);
  expect(data.appointments).toEqual(
    Array.from({ length: count }, (_, index) => ({
      startsAt: startOf(addDays(inDays(7), index)),
      durationMinutes: 120,
      assignee: { name: "Titular" },
      customer: { name: "Todo El Año" },
    })),
  );
  expect(
    new Set(data.appointments.map(({ startsAt }) => startsAt.slice(11, 16))),
  ).toEqual(new Set(["07:30", "08:30"]));
  expect(data.payments).toEqual(
    Array(count).fill({ amountCents: 4550, method: "CASH", status: "PENDING" }),
  );
  expect(data.customers).toEqual([{ name: "Todo El Año" }]);
  expect(data.series).toEqual([
    {
      frequency: "DAILY",
      days,
      startsOn: `${inDays(7)}T00:00:00.000Z`,
      endsOn: `${end}T00:00:00.000Z`,
    },
  ]);
});

test("un solo conflicto no crea nada y se ven todas las fechas afectadas", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Choques");
  for (const [index, days] of [14, 28].entries()) {
    const name = `Ocupada ${index + 1}`;
    await sendRequest(browser, slug, name, `60000030${index}`);
    await openRequest(page, slug, name);
    await approval(page).getByLabel("Fecha").fill(inDays(days));
    await fillApproval(page);
    await approve(page).click();
    await expect(
      page.getByRole("heading", { name: "Visita aprobada" }),
    ).toBeVisible();
  }
  const before = await readBookings(slug);
  await sendSeries(browser, slug, "Serie Larga", { end: inDays(35) });
  await openRequest(page, slug, "Serie Larga");
  await fillApproval(page);
  await approveAndFail(page, "2 se solapan con otras");
  await expect(alert(page).getByRole("listitem")).toHaveCount(2);
  await expect(alert(page)).toContainText("Ocupada 1");
  await expect(alert(page)).toContainText("Ocupada 2");
  // Con uno solo, aunque sea en la última fecha, tampoco se crea nada.
  await until(page).fill(inDays(21));
  await approveAndFail(page, "visita de Ocupada 1");
  await approval(page).getByLabel("Fecha").fill(inDays(21));
  await until(page).fill(inDays(28));
  await approveAndFail(page, "visita de Ocupada 2");
  expect(await readBookings(slug)).toEqual(before);
  await expect(dot(page)).toBeVisible();

  await approval(page).getByLabel("Fecha").fill(inDays(7));
  await until(page).fill(inDays(35));
  await approval(page).getByLabel("Hora").fill("11:30");
  await approve(page).click();
  await expect(approvedSeries(page, 5)).toBeVisible();
  const after = await readBookings(slug);
  expect(after.appointments).toHaveLength(7);
  expect(after.payments).toHaveLength(7);

  // Las visitas de la serie también ocupan su hueco.
  await sendRequest(browser, slug, "Puntual", "600000309");
  await openRequest(page, slug, "Puntual");
  await approval(page).getByLabel("Fecha").fill(inDays(21));
  await approval(page).getByLabel("Hora").fill("12:00");
  await fillApproval(page);
  await approveAndFail(page, "visita de Serie Larga");
});

test("en modo equipo, la serie exige una persona y choca solo con las suyas", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Turnos");
  await useTeam(page, slug);
  const memberPage = await newVisitor(browser);
  const member = newPerson("Berta");
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  await memberPage.context().close();
  await sendSeries(browser, slug, "Serie Uno", { phone: "600000401" });
  await sendSeries(browser, slug, "Serie Dos", { phone: "600000402" });
  const who = page.getByLabel("Quién la hace");

  await openRequest(page, slug, "Serie Uno");
  await fillApproval(page);
  await approval(page).evaluate((form) => {
    (form as HTMLFormElement).noValidate = true;
  });
  await approveAndFail(page, "Elige quién hará las visitas");
  expect(await readBookings(slug)).toEqual(nothing);
  await who.selectOption({ label: "Berta" });
  await approve(page).click();
  await expect(approvedSeries(page, 4)).toBeVisible();

  await openRequest(page, slug, "Serie Dos");
  await fillApproval(page);
  await who.selectOption({ label: "Berta" });
  await approveAndFail(page, "4 se solapan con otras");
  await who.selectOption({ label: "Titular" });
  await approve(page).click();
  await expect(approvedSeries(page, 4)).toBeVisible();
  expect((await readBookings(slug)).payments).toHaveLength(8);

  // Al quitar a Berta, su serie sale una sola vez entre las sin asignar.
  await page.goto(`/panel/${slug}/equipo`);
  await page.getByText("Quitar", { exact: true }).click();
  await page.getByRole("button", { name: "Sí, quitar" }).click();
  await expect(page.getByText(member.email)).toHaveCount(0);
  await page.goto(`/panel/${slug}/solicitudes`);
  const unassigned = page.getByRole("list", { name: "Visitas sin asignar" });
  await expect(unassigned.getByRole("listitem")).toHaveCount(1);
  await unassigned.getByRole("link", { name: "Serie Uno" }).click();
  await expect(page.getByText("Visitas sin asignar: 4")).toBeVisible();
});

test("el servidor no reasigna una visita suelta de una serie", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Fijas");
  await useTeam(page, slug);
  await sendSeries(browser, slug, "Serie Fija", { phone: "600000601" });
  await sendRequest(browser, slug, "Suelta", "600000602");
  const who = page.getByLabel("Quién la hace");
  await openRequest(page, slug, "Serie Fija");
  await fillApproval(page);
  await who.selectOption({ label: "Titular" });
  await approve(page).click();
  await expect(approvedSeries(page, 4)).toBeVisible();
  await expect(page.getByRole("form", { name: "Asignar" })).toHaveCount(0);

  await openRequest(page, slug, "Suelta");
  await approval(page).getByLabel("Hora").fill("16:00");
  await fillApproval(page);
  await who.selectOption({ label: "Titular" });
  await approve(page).click();
  const form = page.getByRole("form", { name: "Asignar" });
  await expect(form).toBeVisible();
  const id = await form.locator('input[name="id"]').inputValue();
  await who.selectOption({ label: "Sin asignar" });
  const action = await capture(
    page,
    page.getByRole("button", { name: "Guardar" }),
  );
  const assigned = async (name: string) =>
    (await readBookings(slug)).appointments
      .filter(({ customer }) => customer.name === name)
      .map(({ assignee }) => assignee?.name ?? null);

  // La misma petición, pero con el identificador de una visita de la serie.
  const visits = await readSeriesVisits(slug);
  expect(visits).toHaveLength(4);
  for (const visit of visits) await replay(page, change(action, id, visit));
  expect(await assigned("Serie Fija")).toEqual(Array(4).fill("Titular"));

  // Control: sin cambiarla, sí vale para la visita puntual.
  await replay(page, action);
  expect(await assigned("Suelta")).toEqual([null]);
});

test("dos aprobaciones a la vez o un fallo a mitad no dejan series a medias", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Enteras");
  await sendSeries(browser, slug, "Serie Única");
  await openRequest(page, slug, "Serie Única");
  await fillApproval(page, "876,54");
  const action = await capture(page, approve(page));
  await withBrokenPayment(87654, async () => {
    expect((await replay(page, action)).status()).toBe(500);
  });
  expect(await readBookings(slug)).toEqual(nothing);

  await Promise.all([1, 2, 3, 4].map(() => replay(page, action)));
  const data = await readBookings(slug);
  expect(data.series).toHaveLength(1);
  expect(data.appointments).toHaveLength(4);
  expect(data.payments).toHaveLength(4);
});

test("rechaza una hora que no existe en alguna fecha de la serie", async ({
  page,
  browser,
}) => {
  // Domingo en que se adelanta el reloj, con margen para empezar antes.
  const lastSunday = (year: number) => {
    const date = new Date(Date.UTC(year, 2, 31));
    date.setUTCDate(31 - date.getUTCDay());
    return date.toISOString().slice(0, 10);
  };
  const year = new Date().getUTCFullYear();
  const sunday =
    lastSunday(year) > inDays(20) ? lastSunday(year) : lastSunday(year + 1);
  const first = new Date(Date.parse(sunday) - 7 * 24 * 60 * 60 * 1000)
    .toISOString()
    .slice(0, 10);

  const slug = await publishBusiness(page, "Limpiezas Reloj");
  await sendSeries(browser, slug, "Madrugadora");
  await openRequest(page, slug, "Madrugadora");
  await approval(page).getByLabel("Fecha").fill(first);
  await pickDays(page, "WEEKLY", [7]);
  await until(page).fill(sunday);
  await approval(page).getByLabel("Hora").fill("02:30");
  await fillApproval(page);
  await approveAndFail(page, "Esa hora no existe el domingo");
  expect(await readBookings(slug)).toEqual(nothing);
});

test("sin JavaScript, nunca aprueba fechas que no se han visto", async ({
  page,
  browser,
}) => {
  const slug = await publishBusiness(page, "Limpiezas Sin Prisa");
  const context = await browser.newContext({
    javaScriptEnabled: false,
    storageState: await page.context().storageState(),
  });
  const early = await context.newPage();
  // El formulario del cliente también se adapta y se envía.
  await fillRequest(early, slug, "Con Calma");
  await expect(until(early)).toBeHidden();
  await mode(early, "Recurrente").check();
  await frequency(early).selectOption("WEEKLY");
  await expect(daysOf(early, "MONTHLY")).toBeHidden();
  await pickDays(early, "WEEKLY", [weekday(inDays(7))]);
  await until(early).fill(inDays(28));
  await send(early).click();
  await expect(received(early)).toBeVisible();

  await openRequest(early, slug, "Con Calma");
  await expect(planned(early)).toHaveCount(4);
  await fillApproval(early);
  await until(early).fill(inDays(21));
  await approve(early).click();
  await expect(alert(early)).toContainText("Las fechas han cambiado");
  await expect(planned(early)).toHaveCount(3);
  // Cambiar el día también obliga a verlas otra vez.
  await pickDays(early, "WEEKLY", [weekday(inDays(8))]);
  await approve(early).click();
  await expect(alert(early)).toContainText("Las fechas han cambiado");
  await expect(planned(early)).toHaveCount(2);
  expect(await readBookings(slug)).toEqual(nothing);
  await approve(early).click();
  await expect(approvedSeries(early, 2)).toBeVisible();
  expect((await readBookings(slug)).payments).toHaveLength(2);
  await context.close();
});
