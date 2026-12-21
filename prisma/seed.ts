import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

// Datos ficticios. Se puede ejecutar varias veces sin duplicarlos.
const examples = [
  {
    name: "Limpiezas Sol (ejemplo)",
    slug: "ejemplo-sol",
    workMode: "SOLO",
    owner: { name: "Dueño de ejemplo Sol", email: "sol@example.com" },
  },
  {
    name: "Limpiezas Mar (ejemplo)",
    slug: "ejemplo-mar",
    workMode: "TEAM",
    owner: { name: "Dueño de ejemplo Mar", email: "mar@example.com" },
  },
] as const;

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error("Falta DATABASE_URL en el archivo .env");

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

try {
  for (const { owner, ...business } of examples) {
    await prisma.$transaction(async (tx) => {
      const { id: businessId } = await tx.business.upsert({
        where: { slug: business.slug },
        update: {},
        create: business,
      });
      const { id: userId } = await tx.user.upsert({
        where: { email: owner.email },
        update: {},
        create: owner,
      });
      await tx.membership.upsert({
        where: { businessId_userId: { businessId, userId } },
        update: {},
        create: { businessId, userId, role: "OWNER" },
      });
    });
  }
  console.log(`Datos de ejemplo listos: ${examples.length} negocios.`);
} finally {
  await prisma.$disconnect();
}
