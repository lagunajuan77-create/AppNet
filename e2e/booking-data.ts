// Consulta lo que se ha creado en un negocio de pruebas, o hace fallar a
// propósito los pagos de un importe concreto.
// Uso: node e2e/booking-data.ts <read|series-visits|forget-address|block|unblock> <slug|céntimos>
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const connectionString = process.env.E2E_DATABASE_URL;
if (!connectionString?.endsWith("/appnet_test")) {
  throw new Error("Solo se puede usar con la base appnet_test");
}
const [command, value] = process.argv.slice(2);

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
try {
  if (command === "read") {
    const where = { business: { slug: value } };
    const [customers, series, appointments, payments] = await Promise.all([
      prisma.customer.findMany({ where, select: { name: true } }),
      prisma.appointmentSeries.findMany({
        where,
        select: { frequency: true, days: true, startsOn: true, endsOn: true },
      }),
      prisma.appointment.findMany({
        where,
        select: {
          startsAt: true,
          durationMinutes: true,
          assignee: { select: { name: true } },
          customer: { select: { name: true } },
        },
        orderBy: { startsAt: "asc" },
      }),
      prisma.payment.findMany({
        where,
        select: { amountCents: true, method: true, status: true },
      }),
    ]);
    console.log(JSON.stringify({ customers, series, appointments, payments }));
  } else if (command === "series-visits") {
    const visits = await prisma.appointment.findMany({
      where: { business: { slug: value }, seriesId: { not: null } },
      select: { id: true },
    });
    console.log(JSON.stringify(visits.map(({ id }) => id)));
  } else if (command === "forget-address") {
    await prisma.bookingRequest.updateMany({
      where: { business: { slug: value } },
      data: {
        area: "Centro",
        street: null,
        unit: null,
        postalCode: null,
        city: null,
      },
    });
  } else {
    const cents = Number(value);
    if (!Number.isInteger(cents)) throw new Error("Importe no válido");
    const name = `"e2e_block_${cents}"`;
    await prisma.$executeRawUnsafe(
      `ALTER TABLE "Payment" DROP CONSTRAINT IF EXISTS ${name}`,
    );
    if (command === "block") {
      await prisma.$executeRawUnsafe(
        `ALTER TABLE "Payment" ADD CONSTRAINT ${name} CHECK ("amountCents" <> ${cents}) NOT VALID`,
      );
    }
  }
} finally {
  await prisma.$disconnect();
}
