import { getDatabaseStatus } from "@/server/database/status";

export const dynamic = "force-dynamic";

export async function GET() {
  const database = await getDatabaseStatus();
  const ready = database === "connected";
  return Response.json(
    { status: ready ? "ok" : "degraded", database },
    { status: ready ? 200 : 503 },
  );
}
