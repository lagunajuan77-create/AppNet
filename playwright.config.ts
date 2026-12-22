import { randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { defineConfig } from "@playwright/test";

if (existsSync(".env")) process.loadEnvFile(".env");
if (!process.env.DATABASE_URL) throw new Error("Falta DATABASE_URL en .env");

// Mismo PostgreSQL, pero en una base aparte: las pruebas no tocan tus datos.
const databaseUrl = new URL(process.env.DATABASE_URL);
databaseUrl.pathname = "/appnet_test";
process.env.E2E_DATABASE_URL = databaseUrl.href;

const baseURL = "http://localhost:3100";

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  use: {
    baseURL,
    // Usa el Edge que ya trae Windows; no hay que descargar otro navegador.
    channel: "msedge",
    trace: "retain-on-failure",
  },
  webServer: {
    command:
      "npx prisma migrate deploy && npx next build && npx next start -H localhost -p 3100",
    url: `${baseURL}/api/v1/health`,
    timeout: 120_000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: databaseUrl.href,
      BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
      BETTER_AUTH_URL: baseURL,
      EMAIL_PROVIDER: "local",
      LOCAL_STORAGE_DIR: "test-results/archivos",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
