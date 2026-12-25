"use client";
// Taps made without internet. Only actions that are safe to repeat go through here,
// and only what is needed to send them later is kept on the phone.
import { OfflineError, call } from "./client";
import { istDate } from "./format";

interface Job { url: string; method: string; data: Record<string, unknown>; day: string }
const KEY = "p50_outbox";
export const OUTBOX_EVENT = "p50:outbox";

function read(): Job[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? "[]") as Job[]; } catch { return []; }
}
function write(jobs: Job[]) {
  if (jobs.length) localStorage.setItem(KEY, JSON.stringify(jobs));
  else localStorage.removeItem(KEY);
  window.dispatchEvent(new Event(OUTBOX_EVENT));
}
const same = (a: Job, b: Job) => a.url === b.url && a.data.parentId === b.data.parentId;
export const waiting = () => read().length;

export async function sendOrKeep(url: string, method: string, data: Record<string, unknown>): Promise<"sent" | "kept"> {
  try {
    await call(url, method, data);
    return "sent";
  } catch (e) {
    if (!(e instanceof OfflineError)) throw e;
    const job = { url, method, data, day: istDate() };
    write([...read().filter((j) => !same(j, job)), job]); // the latest tap wins
    return "kept";
  }
}

let busy = false;
/** Sends what is waiting. "Taken today" from an earlier day would be wrong today, so those are dropped. */
export async function flush() {
  if (busy) return 0;
  busy = true;
  let sent = 0;
  try {
    for (const job of read()) {
      if (job.day === istDate()) {
        try { await call(job.url, job.method, job.data); sent++; } catch (e) { if (e instanceof OfflineError) break; }
      }
      write(read().filter((j) => !same(j, job)));
    }
  } finally { busy = false; }
  return sent;
}
