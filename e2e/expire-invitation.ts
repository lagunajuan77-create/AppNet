// Caduca la invitación de un correo de pruebas. Uso: node e2e/expire-invitation.ts <correo>
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.ts";

const connectionString = process.env.E2E_DATABASE_URL;
if (!connectionString?.endsWith("/appnet_test")) {
  throw new Error("Solo se puede usar con la base appnet_test");
}

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString }),
});
try {
  const { count } = await prisma.invitation.updateMany({
    where: { email: process.argv[2] },
    data: { expiresAt: new Date(Date.now() - 1000) },
  });
  if (count !== 1) throw new Error(`Invitaciones encontradas: ${count}`);
} finally {
  await prisma.$disconnect();
}
