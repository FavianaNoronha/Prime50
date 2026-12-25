import { remindExpiring } from "./lib/documents";
import { runChaiLadder } from "./lib/escalation-engine";
import { runMedAlerts } from "./lib/med-alerts";
import { runOffers } from "./lib/offers";

/** While the server runs: job requests, the missed-chai ladder, missed medicines and paper-expiry reminders. TIMERS=off leaves this to a scheduler calling /api/cron/chai-check. */
export function startTimers() {
  const holder = globalThis as { __p50timer?: NodeJS.Timeout };
  clearInterval(holder.__p50timer);
  let busy = false;
  holder.__p50timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await runOffers(); await runChaiLadder(); await runMedAlerts(); await remindExpiring(); } catch (e) { console.error("Timer", e); }
    busy = false;
  }, 60_000);
  holder.__p50timer.unref();
}
