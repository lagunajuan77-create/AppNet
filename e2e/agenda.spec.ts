import { expect, type Browser, type Page } from "@playwright/test";
import { addDays, toInstant } from "../src/modules/bookings/local-date";
import {
  formatExactTime,
  formatTimeRange,
} from "../src/modules/bookings/messages";
import { getPeriod, readDate } from "../src/modules/calendar/periods";
import {
  newPerson,
  newVisitor,
  setMembership,
  signUpAndEnter,
  test,
} from "./helpers";
import {
  approval,
  approve,
  fillApproval,
  fillRequest,
  inDays,
  openRequest,
  publishBusiness,
  received,
  send,
  sendRequest,
  useTeam,
} from "./booking-helpers";

const ZONE = "Europe/Madrid";
const day = (page: Page, date: string) => page.locator(`#dia-${date}`);
const visits = (page: Page, date: string) => day(page, date).getByRole("link");

type Options = { date?: string; time?: string; person?: string };

/** El propietario aprueba una solicitud que ya está en la bandeja. */
async function approveIt(
  page: Page,
  slug: string,
  name: string,
  { date, time, person }: Options,
) {
  await openRequest(page, slug, name);
  if (date) await approval(page).getByLabel("Fecha").fill(date);
  if (time) await approval(page).getByLabel("Hora").fill(time);
  await fillApproval(page);
  if (person) {
    await page.getByLabel("Quién la hace").selectOption({ label: person });
  }
  await approve(page).click();
  await expect(
    page.getByRole("heading", { name: /^Visitas? aprobadas?/ }),
  ).toBeVisible();
}

let phones = 0;
async function addVisit(
  page: Page,
  browser: Browser,
  slug: string,
  name: string,
  options: Options,
) {
  phones += 1;
  await sendRequest(browser, slug, name, String(600000700 + phones));
  await approveIt(page, slug, name, options);
}

async function openAgenda(
  page: Page,
  slug: string,
  view: "semana" | "mes",
  date: string,
) {
  await page.goto(`/panel/${slug}/agenda?vista=${view}&fecha=${date}`);
}

test("calcula las semanas, los meses y las horas repetidas", () => {
  const week = getPeriod("semana", "2027-01-03");
  expect(week.days).toHaveLength(7);
  expect([week.days[0], week.days[6]]).toEqual(["2026-12-28", "2027-01-03"]);
  expect([week.previous, week.next]).toEqual(["2026-12-21", "2027-01-04"]);
  expect(getPeriod("semana", "2027-01-04").days[0]).toBe("2027-01-04");
  const month = getPeriod("mes", "2028-02-29");
  expect(month.days).toHaveLength(29);
  expect([month.previous, month.next]).toEqual(["2028-01-01", "2028-03-01"]);

  expect(readDate("2027-02-28", ZONE)).toBe("2027-02-28");
  for (const value of ["2027-02-30", "hoy", "9999-12-31", ["a"], undefined]) {
    expect(readDate(value, ZONE)).toBe(readDate(null, ZONE));
  }

  // El 31 de octubre de 2027 las 02:30 pasan dos veces en Madrid.
  expect(formatExactTime(new Date("2027-10-31T00:30:00Z"), ZONE)).toBe(
    "02:30 (antes del cambio de hora)",
  );
  expect(formatExactTime(new Date("2027-10-31T01:30:00Z"), ZONE)).toBe(
    "02:30 (después del cambio de hora)",
  );
  expect(formatExactTime(new Date("2027-10-31T02:00:00Z"), ZONE)).toBe("03:00");
  // A las 23:00 de Madrid: una hora llega a medianoche; media, no.
  const late = new Date("2027-01-15T22:00:00Z");
  expect(formatTimeRange(late, 30, ZONE)).toBe("23:00 – 23:30");
  expect(formatTimeRange(late, 60, ZONE)).toBe("23:00 – 00:00 (día siguiente)");
  expect(formatExactTime(new Date("2027-03-28T01:00:00Z"), ZONE)).toBe("03:00");
});

test("el propietario ve sus visitas por semana y por mes, y sus datos", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Agenda");
  const client = await newVisitor(browser);
  await fillRequest(client, slug, "Serie Semanal");
  await client.getByRole("radio", { name: "Recurrente" }).check();
  await client.getByLabel("¿Cada cuánto?").selectOption("WEEKLY");
  const weekday = new Date(inDays(7)).getUTCDay() || 7;
  await client.locator('[name="days-WEEKLY"]').selectOption(String(weekday));
  await client.getByLabel("Repetir hasta").fill(inDays(21));
  await client.getByLabel("Detalles").fill("Las llaves, en portería.");
  await send(client).click();
  await expect(received(client)).toBeVisible();
  await client.context().close();
  await approveIt(page, slug, "Serie Semanal", {});
  await addVisit(page, browser, slug, "Puntual", {
    date: inDays(7),
    time: "13:00",
  });

  // Se llega desde el menú y se empieza por la semana de hoy.
  await page
    .getByRole("navigation", { name: "Negocio" })
    .getByRole("link", { name: "Agenda" })
    .click();
  await expect(page.getByRole("heading", { name: "Agenda" })).toBeVisible();
  const today = readDate(null, ZONE);
  await expect(day(page, today)).toHaveAttribute("aria-current", "date");
  await page.getByRole("link", { name: "Siguiente" }).click();
  const first = visits(page, inDays(7));
  await expect(first).toHaveCount(2);
  await expect(first.nth(0)).toContainText("09:30 – 11:30");
  await expect(first.nth(0)).toContainText("Serie Semanal");
  await expect(first.nth(0)).toContainText("Visita de una serie");
  await expect(first.nth(0)).toContainText("Titular");
  await expect(first.nth(1)).toContainText("13:00 – 15:00");
  await expect(first.nth(1)).not.toContainText("serie");
  await page.getByRole("link", { name: "Siguiente" }).click();
  await expect(visits(page, inDays(14))).toHaveCount(1);
  await page.getByRole("link", { name: "Anterior" }).click();
  await expect(first).toHaveCount(2);
  await page.getByRole("link", { name: "Hoy" }).click();
  await expect(day(page, today)).toBeVisible();

  // El mes enseña las mismas visitas y el detalle vuelve a él.
  await openAgenda(page, slug, "mes", inDays(7));
  await page.getByRole("link", { name: "09:30 Serie Semanal" }).first().click();
  await expect(
    page.getByRole("heading", { name: "Visita a Serie Semanal" }),
  ).toBeVisible();
  const main = page.getByRole("main");
  for (const text of [
    "09:30 – 11:30",
    "2 h",
    "Limpieza profunda",
    "+34 600 111 222",
    "Calle Mayor 1, 2.º B, 28013 Madrid",
    "Cada semana, el",
    "Las llaves, en portería.",
    "Titular",
    "45,50",
    "Pendiente · Efectivo",
  ]) {
    await expect(main).toContainText(text, { ignoreCase: true });
  }
  await page.getByRole("link", { name: "Volver a la agenda" }).click();
  await expect(page.getByRole("list", { name: "Días del mes" })).toBeVisible();
  await expect(main.locator("form, button, input, select")).toHaveCount(0);

  // Una dirección inventada no rompe la página.
  await page.goto(`/panel/${slug}/agenda?vista=siglo&fecha=2027-02-30`);
  await expect(day(page, today)).toBeVisible();
  for (const id of ["nada", "00000000-0000-4000-8000-000000000000"]) {
    const response = await page.request.get(`/panel/${slug}/agenda/${id}`);
    expect(response.status()).toBe(404);
  }
});

test("cada miembro ve solo sus visitas, sin precios ni pagos", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Permisos");
  await useTeam(page, slug);
  const member = newPerson("Berta");
  const memberPage = await newVisitor(browser);
  await signUpAndEnter(memberPage, member);
  await setMembership(slug, member, "MEMBER");
  const outsider = await newVisitor(browser);
  const otherSlug = await publishBusiness(outsider, "Limpiezas Fisgonas");
  const anonymous = await newVisitor(browser);
  const date = inDays(7);
  await addVisit(page, browser, slug, "De Berta", { person: "Berta" });
  await addVisit(page, browser, slug, "Del Titular", { person: "Titular" });
  await addVisit(page, browser, slug, "De Nadie", {});

  // El propietario ve las tres y distingue la que no tiene persona.
  await openAgenda(page, slug, "semana", date);
  await expect(visits(page, date)).toHaveCount(3);
  await expect(
    visits(page, date).filter({ hasText: "Sin asignar" }),
  ).toHaveText(/De Nadie/);
  await openAgenda(page, slug, "mes", date);
  await expect(
    page.getByRole("link", { name: "3 visitas, con visitas sin asignar" }),
  ).toBeVisible();
  await openAgenda(page, slug, "semana", date);
  const paths: Record<string, string> = {};
  for (const name of ["De Berta", "Del Titular", "De Nadie"]) {
    const href = await visits(page, date)
      .filter({ hasText: name })
      .getAttribute("href");
    paths[name] = new URL(href!, page.url()).pathname;
  }

  for (const view of ["semana", "mes"] as const) {
    await openAgenda(memberPage, slug, view, date);
    await expect(
      memberPage.getByRole("heading", { name: "Mi agenda" }),
    ).toBeVisible();
    await expect(
      memberPage.getByText("1 visita", { exact: true }),
    ).toBeVisible();
    const html = await memberPage.content();
    expect(html).toContain("De Berta");
    expect(html).not.toContain("Del Titular");
    expect(html).not.toContain("De Nadie");
    expect(html).not.toContain("Calle Mayor");
  }

  // Tampoco pidiendo el detalle directamente.
  const read = async (visitor: Page, path: string) => {
    const response = await visitor.request.get(path, { maxRedirects: 0 });
    return { status: response.status(), text: await response.text() };
  };
  const own = await read(memberPage, paths["De Berta"]);
  expect(own.status).toBe(200);
  expect(own.text).toContain("Calle Mayor 1, 2.º B, 28013 Madrid");
  // El miembro solo consulta: no hay nada que enviar.
  await memberPage.goto(paths["De Berta"]);
  await expect(
    memberPage.getByRole("main").locator("form, button, input, select"),
  ).toHaveCount(0);
  for (const secret of ["45,50", "4550", "Efectivo", "CASH", "Precio"]) {
    expect(own.text).not.toContain(secret);
  }
  expect(own.text).not.toContain("Ver la solicitud");
  expect((await read(page, paths["De Berta"])).text).toContain("45,50");
  for (const name of ["Del Titular", "De Nadie"]) {
    const response = await read(memberPage, paths[name]);
    expect(response.status).toBe(404);
    expect(response.text).not.toContain(name);
  }
  // Ni desde otro negocio, ni sin entrar.
  const id = paths["De Berta"].split("/").at(-1);
  for (const path of [
    `/panel/${slug}/agenda`,
    paths["De Berta"],
    `/panel/${otherSlug}/agenda/${id}`,
  ]) {
    const response = await read(outsider, path);
    expect(response.status).toBe(404);
    expect(response.text).not.toContain("De Berta");
    expect((await read(anonymous, path)).status).toBe(307);
  }

  // Al salir del equipo deja de ver también las que eran suyas.
  await setMembership(slug, member, "NONE");
  for (const path of [`/panel/${slug}/agenda`, paths["De Berta"]]) {
    expect((await read(memberPage, path)).status).toBe(404);
  }
  for (const visitor of [memberPage, outsider, anonymous]) {
    await visitor.context().close();
  }
});

test("cada visita sale en su día y su hora local, también al cambiar el reloj", async ({
  page,
  browser,
}) => {
  // Próximo domingo de octubre en que se atrasa el reloj.
  const lastSunday = (year: number) => {
    const date = new Date(Date.UTC(year, 9, 31));
    date.setUTCDate(31 - date.getUTCDay());
    return date.toISOString().slice(0, 10);
  };
  const year = new Date().getUTCFullYear();
  const sunday =
    lastSunday(year) > inDays(3) ? lastSunday(year) : lastSunday(year + 1);

  const slug = await publishBusiness(page, "Limpiezas Nocturnas");
  // A las 00:30 en Madrid todavía es el día anterior en la hora universal.
  await addVisit(page, browser, slug, "Medianoche", {
    date: inDays(8),
    time: "00:30",
  });
  await addVisit(page, browser, slug, "Trasnocha", {
    date: inDays(8),
    time: "23:00",
  });
  await addVisit(page, browser, slug, "Reloj", { date: sunday, time: "02:30" });
  expect(
    toInstant(`${inDays(8)}T00:30`, ZONE)!
      .toISOString()
      .slice(0, 10),
  ).toBe(inDays(7));

  await openAgenda(page, slug, "semana", inDays(8));
  await expect(visits(page, inDays(8)).first()).toContainText("00:30 – 02:30");
  await expect(visits(page, inDays(8)).last()).toContainText(
    "23:00 – 01:00 (día siguiente)",
  );
  // Sale solo en el día en que empieza, y el detalle avisa igual.
  await expect(page.getByText("Trasnocha")).toHaveCount(1);
  await page.getByRole("link", { name: /Trasnocha/ }).click();
  await expect(page.getByRole("main")).toContainText(
    "23:00 – 01:00 (día siguiente)",
  );
  await openAgenda(page, slug, "semana", sunday);
  await expect(visits(page, sunday)).toContainText(
    "02:30 (antes del cambio de hora) – 03:30",
  );
  await visits(page, sunday).click();
  await expect(page.getByRole("main")).toContainText(
    "02:30 (antes del cambio de hora) – 03:30",
  );
  // El lunes siguiente ya es otra semana.
  await openAgenda(page, slug, "semana", addDays(sunday, 1));
  await expect(page.getByText("No hay visitas en estas fechas.")).toBeVisible();
});

test("la agenda se usa a 360 px y el mes resume los días llenos", async ({
  page,
  browser,
}) => {
  test.slow();
  const slug = await publishBusiness(page, "Limpiezas Bolsillo");
  const date = inDays(7);
  for (const [index, time] of ["08:00", "10:00", "12:00", "14:00"].entries()) {
    await addVisit(page, browser, slug, `Cliente ${index + 1}`, { time });
  }
  await openAgenda(page, slug, "mes", date);
  await expect(
    page.getByRole("link", { name: /^\d\d:00 Cliente/ }),
  ).toHaveCount(3);
  await page.getByRole("link", { name: "Ver 1 más" }).click();
  await expect(visits(page, date)).toHaveCount(4);

  await page.setViewportSize({ width: 360, height: 780 });
  const fits = () =>
    page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  expect(await fits()).toBe(true);
  await page
    .getByRole("navigation", { name: "Vista" })
    .getByRole("link", { name: "Mes" })
    .click();
  await expect(page.getByRole("list", { name: "Días del mes" })).toBeVisible();
  expect(await fits()).toBe(true);
  // En el móvil, el día lleva a su semana y de ahí al detalle.
  await page.getByRole("link", { name: /: 4 visitas$/ }).click();
  await expect(visits(page, date)).toHaveCount(4);
  await visits(page, date).first().click();
  await expect(
    page.getByRole("heading", { name: "Visita a Cliente 1" }),
  ).toBeVisible();
  expect(await fits()).toBe(true);
});
