import { existsSync } from "node:fs";
import { defineConfig } from "prisma/config";

if (existsSync(".env")) process.loadEnvFile(".env");

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "node prisma/seed.ts",
  },
  // Vacía si aún no hay .env: permite generar el cliente sin base de datos.
  datasource: { url: process.env.DATABASE_URL ?? "" },
});
