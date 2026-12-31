import { timingSafeEqual } from "node:crypto";
import { HttpError, requireUser, route } from "@/lib/api";
import { runCases } from "@/lib/cases";
import { remindExpiring } from "@/lib/documents";
import { runChaiLadder } from "@/lib/escalation-engine";
import { fromIst, istDate } from "@/lib/format";
import { runGate } from "@/lib/gate";
import { runMedAlerts } from "@/lib/med-alerts";
import { runOffers } from "@/lib/offers";
import { closeMonths } from "@/lib/pay";
import { remindRenewals } from "@/lib/plan-reminders";
import { runSos } from "@/lib/sos";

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
  const now = at ? fromIst(istDate(), at) : undefined;
  const sos = at ? [] : await runSos();
  const steps = await runChaiLadder(now), medicines = await runMedAlerts(now);
  if (cron) { await remindExpiring(); await remindRenewals(); await closeMonths(); }
  const gate = await runGate(now);
  const cases = at ? 0 : await runCases();
  const offers = at ? [] : await runOffers();
  return { sos, steps, medicines, offers, cases, gate };
});
export const GET = POST; // Vercel Cron sends a GET
