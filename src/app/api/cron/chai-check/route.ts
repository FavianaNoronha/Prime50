import { timingSafeEqual } from "node:crypto";
import { HttpError, requireUser, route } from "@/lib/api";
import { remindExpiring } from "@/lib/documents";
import { runChaiLadder } from "@/lib/escalation-engine";
import { fromIst, istDate } from "@/lib/format";

const fromCron = (req: Request) => {
  const secret = process.env.CRON_SECRET, got = req.headers.get("authorization") ?? "";
  const want = `Bearer ${secret}`;
  return !!secret && got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want));
};

/** Called every few minutes by a scheduler, which also sends renewal reminders, or by ops. In demo mode ops may pretend it is another time with ?at=11:30. */
export const POST = route(async (req) => {
  const cron = fromCron(req);
  if (!cron) await requireUser("ADMIN");
  const at = new URL(req.url).searchParams.get("at");
  if (at && (cron || process.env.NEXT_PUBLIC_DEMO_MODE !== "true" || !/^([01]\d|2[0-3]):[0-5]\d$/.test(at))) throw new HttpError(400, "That time cannot be used here.");
  const steps = await runChaiLadder(at ? fromIst(istDate(), at) : undefined);
  if (cron) await remindExpiring();
  return { steps };
});
export const GET = POST; // Vercel Cron sends a GET
