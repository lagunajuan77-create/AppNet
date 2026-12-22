import "server-only";
import { createHmac } from "node:crypto";
import { getPrisma } from "@/server/database/client";

type Limit = { max: number; seconds: number };

/**
 * Cuenta un uso y dice si sigue dentro del límite. Se guarda en la base de
 * datos para que valga entre todos los servidores, y con una huella en lugar
 * del valor original, que puede ser una dirección IP.
 */
export async function consumeLimit(
  name: string,
  value: string,
  { max, seconds }: Limit,
) {
  const secret = process.env.BETTER_AUTH_SECRET;
  if (!secret) throw new Error("Falta BETTER_AUTH_SECRET en .env");
  const key = createHmac("sha256", secret)
    .update(`${name}:${value}`)
    .digest("hex");
  const prisma = getPrisma();

  // Solo cuenta el reloj de la base, para que todos los servidores coincidan.
  const [{ count }] = await prisma.$queryRaw<{ count: number }[]>`
    INSERT INTO "RateLimit" ("key", "count", "resetAt")
    VALUES (${key}, 1, now() + make_interval(secs => ${seconds}::int))
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN "RateLimit"."resetAt" <= now()
        THEN 1 ELSE "RateLimit"."count" + 1 END,
      "resetAt" = CASE WHEN "RateLimit"."resetAt" <= now()
        THEN EXCLUDED."resetAt" ELSE "RateLimit"."resetAt" END
    RETURNING "count"`;
  // Borra los contadores terminados para no acumularlos.
  if (count === 1) {
    await prisma.$executeRaw`DELETE FROM "RateLimit" WHERE "resetAt" <= now()`;
  }
  return count <= max;
}
