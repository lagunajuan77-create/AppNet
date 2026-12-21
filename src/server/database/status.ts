import { getPrisma } from "./client";

export type DatabaseStatus = "connected" | "not-configured" | "unavailable";

export async function getDatabaseStatus(): Promise<DatabaseStatus> {
  if (!process.env.DATABASE_URL) return "not-configured";
  try {
    await getPrisma().$queryRaw`SELECT 1`;
    return "connected";
  } catch (error) {
    // Solo el tipo de error: el mensaje podría incluir datos de la conexión.
    console.error(
      "No se pudo conectar con PostgreSQL:",
      error instanceof Error ? error.name : "error desconocido",
    );
    return "unavailable";
  }
}
