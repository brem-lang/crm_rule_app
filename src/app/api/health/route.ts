import { connection } from "next/server";

// Liveness check for uptime monitors. Runs per request (not prerendered)
// and intentionally returns no environment or version details.
export async function GET() {
  await connection();
  return Response.json(
    { status: "ok", time: new Date().toISOString() },
    { headers: { "Cache-Control": "no-store" } },
  );
}
