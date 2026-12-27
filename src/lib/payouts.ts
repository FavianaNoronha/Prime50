import "server-only";
import type { User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { earnings } from "./earnings";
import { fmtDate, istClock, istDate, money } from "./format";
import { notifyOther } from "./notifications";
import { contactOf } from "./phone";

/** The last Sunday that is over, in India. A payout covers everything up to then. */
export function lastSunday(now = new Date()) {
  const back = istClock(now).getUTCDay() || 7;
  return istDate(new Date(now.getTime() - back * 86400_000));
}

/** Puts everything that is earned and not yet paid into one payout for each helper. Running it twice changes nothing. */
export async function makePayouts(staff: User, upTo = lastSunday()) {
  if (upTo > istDate()) throw new HttpError(400, "Please choose a day that is over.");
  const helpers = await db.companionProfile.findMany({ include: { user: true, bank: true } });
  let made = 0, total = 0; const noBank: string[] = [];
  for (const c of helpers) {
    const due = (await earnings(c.id)).filter((e) => !e.waiting && !e.paid && e.amount > 0 && e.day <= upTo);
    if (!due.length) continue;
    if (!c.bank) { noBank.push(c.user.name); await notifyOther(contactOf(c.user), "Your payout is ready, but we do not know where to send it. Please add your bank or UPI details under Earnings."); continue; }
    const amount = due.reduce((n, e) => n + e.amount, 0);
    try {
      await db.payout.create({ data: { companionId: c.id, amount, upTo, madeBy: staff.name, items: { create: due.map((e) => ({ earnedId: e.id, amount: e.amount })) } } });
      made++; total += amount;
    } catch (e) { if ((e as { code?: string }).code !== "P2002") throw e; } // someone else is making the same payouts right now
  }
  return { made, total, noBank };
}

/** Ticked off after the money was sent from the bank. The app itself moves no money. */
export async function markSent(staff: User, id: string, reference: string) {
  const done = await db.payout.updateMany({ where: { id, status: "READY" }, data: { status: "SENT", reference, sentBy: staff.name, sentAt: new Date() } });
  if (!done.count) throw new HttpError(409, "This payout is already ticked off.");
  const p = await db.payout.findUniqueOrThrow({ where: { id }, include: { companion: { include: { user: true, bank: true } } } });
  await notifyOther(contactOf(p.companion.user), `${money(p.amount, "INR")} is on its way to you (${p.companion.bank?.hint ?? "your account"}), for work up to ${fmtDate(new Date(`${p.upTo}T12:00:00+05:30`))}. Reference: ${reference}.`);
}
