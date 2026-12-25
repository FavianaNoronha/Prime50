import { remindExpiring } from "./lib/documents";
import { runChaiLadder } from "./lib/escalation-engine";

/** While the server runs: the missed-chai ladder and paper-expiry reminders. TIMERS=off leaves this to a scheduler calling /api/cron/chai-check. */
export function startTimers() {
  const holder = globalThis as { __p50timer?: NodeJS.Timeout };
  clearInterval(holder.__p50timer);
  let busy = false;
  holder.__p50timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try { await runChaiLadder(); await remindExpiring(); } catch (e) { console.error("Timer", e); }
    busy = false;
  }, 60_000);
  holder.__p50timer.unref();
}
