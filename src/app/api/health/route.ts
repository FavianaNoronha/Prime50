import { db } from "@/lib/db";

/** For the host and an outside monitor: 200 only while the database answers and the every-minute checks are running. */
export async function GET() {
  const tick = (globalThis as { __p50tick?: number }).__p50tick;
  const timers = process.env.TIMERS === "off" || (!!tick && Date.now() - tick < 5 * 60_000);
  const database = await db.$queryRaw`SELECT 1`.then(() => true, () => false);
  return Response.json({ database, timers }, { status: database && timers ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
export const dynamic = "force-dynamic";
