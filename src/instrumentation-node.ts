import { runCases } from "./lib/cases";
import { remindExpiring } from "./lib/documents";
import { runChaiLadder } from "./lib/escalation-engine";
import { runGate } from "./lib/gate";
import { runMedAlerts } from "./lib/med-alerts";
import { runOffers } from "./lib/offers";
import { closeMonths } from "./lib/pay";
import { remindRenewals } from "./lib/plan-reminders";
import { runSos } from "./lib/sos";

/** While the server runs: unanswered SOS alerts, job requests, the missed-chai ladder, missed medicines, paper-expiry reminders and the end of each pay month. TIMERS=off leaves this to a scheduler calling /api/cron/chai-check. */
export function startTimers() {
  const holder = globalThis as { __p50timer?: NodeJS.Timeout; __p50tick?: number };
  holder.__p50tick = Date.now();
  clearInterval(holder.__p50timer);
  let busy = false;
  holder.__p50timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    // Each on its own, so a fault in one never stops the others. An unanswered SOS always comes first.
    for (const job of [runSos, runOffers, runGate, runCases, runChaiLadder, runMedAlerts, remindExpiring, remindRenewals, closeMonths]) try { await job(); } catch (e) { console.error("Timer", job.name, e); }
    holder.__p50tick = Date.now();
    busy = false;
  }, 60_000);
  holder.__p50timer.unref();
}
