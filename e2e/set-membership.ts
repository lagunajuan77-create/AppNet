// Cambia el papel de una persona en un negocio de pruebas, sin invitación.
// Uso: node e2e/set-membership.ts <slug> <correo> <OWNER|MEMBER|NONE>
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const connectionString = process.env.E2E_DATABASE_URL;
if (!connectionString?.endsWith("/appnet_test")) {
  throw new Error("Solo se puede usar con la base appnet_test");
}
const [slug, email, role] = process.argv.slice(2);
if (role !== "OWNER" && role !== "MEMBER" && role !== "NONE") {
  throw new Error("Papel no válido");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
try {
  const { id: businessId } = await prisma.business.findUniqueOrThrow({
    where: { slug },
  });
  const { id: userId } = await prisma.user.findUniqueOrThrow({
    where: { email },
  });
  if (role === "NONE") {
    await prisma.membership.deleteMany({ where: { businessId, userId } });
  } else {
    await prisma.membership.upsert({
      where: { businessId_userId: { businessId, userId } },
      update: { role },
      create: { businessId, userId, role },
    });
  }
  console.log(businessId);
} finally {
  await prisma.$disconnect();
}
