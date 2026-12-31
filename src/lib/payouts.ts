import "server-only";
import type { User } from "@prisma/client";
import { HttpError } from "./api";
import { db } from "./db";
import { earnings } from "./earnings";
import { fmtDate, istClock, istDate, money } from "./format";
import { mine } from "./helper";
import { notifyOps, notifyOther } from "./notifications";
import { closeMonths, readRules } from "./pay";
import { monthOf, payUpTo, type PayRules } from "./pay-rules";
import { contactOf } from "./phone";

const taken = (e: unknown) => (e as { code?: string }).code === "P2002";

/** Puts everything that is earned and not yet paid into one payout for each helper, less any advance. Running it twice changes nothing. */
export async function makePayouts(staff: User, asked?: string) {
  await closeMonths();
  const rules = await readRules(), upTo = asked ?? payUpTo(rules.cycle);
  if (upTo > istDate()) throw new HttpError(400, "Please choose a day that is over.");
  const helpers = await db.companionProfile.findMany({ include: { user: true, bank: true } });
  let made = 0, total = 0; const noBank: string[] = [];
  for (const c of helpers) {
    const due = (await earnings(c.id)).filter((e) => !e.waiting && !e.paid && e.amount > 0 && e.day <= upTo);
    if (!due.length) continue;
    if (!c.bank) { noBank.push(c.user.name); await notifyOther(contactOf(c.user), "Your payout is ready, but we do not know where to send it. Please add your bank or UPI details under Earnings."); continue; }
    const earned = due.reduce((n, e) => n + e.amount, 0);
    try {
      const amount = await db.$transaction(async (tx) => {
        // An advance is only taken off for a month this payout covers, and never leaves less than nothing.
        const early = (await tx.payout.findMany({ where: { companionId: c.id, kind: "ADVANCE", settled: false, upTo: { lte: `${monthOf(upTo)}-31` } }, orderBy: { createdAt: "asc" } }));
        let off = 0; const done: string[] = [];
        for (const a of early) if (off + a.amount <= earned) { off += a.amount; done.push(a.id); }
        await tx.payout.updateMany({ where: { id: { in: done } }, data: { settled: true } });
        await tx.payout.create({ data: { companionId: c.id, amount: earned - off, advance: off, gigFee: Math.round((earned * rules.gigPct) / 100), upTo, madeBy: staff.name, items: { create: due.map((e) => ({ earnedId: e.id, amount: e.amount })) } } });
        return earned - off;
      });
      made++; total += amount;
    } catch (e) { if (!taken(e)) throw e; } // someone else is making the same payouts right now
  }
  return { made, total, noBank };
}

/** What a helper may draw now, or why not. */
export async function advanceState(companionId: string, rules: PayRules, now = new Date()): Promise<{ amount: number; why: string | null }> {
  const month = monthOf(istDate(now));
  if (rules.cycle !== "MONTHLY" || !rules.advancePct) return { amount: 0, why: "No advances are given at the moment." };
  if (istClock(now).getUTCDate() < rules.advanceDay) return { amount: 0, why: `You can ask from day ${rules.advanceDay} of the month.` };
  if (await db.payout.count({ where: { advanceKey: `${companionId}:${month}` } })) return { amount: 0, why: "You have already asked this month." };
  const ready = (await earnings(companionId)).filter((e) => !e.waiting && !e.paid && monthOf(e.day) === month).reduce((n, e) => n + e.amount, 0), amount = Math.floor((ready * rules.advancePct) / 100 / 10) * 10;
  return amount ? { amount, why: null } : { amount: 0, why: "There is nothing to draw yet this month." };
}
export async function askAdvance(user: User) {
  const c = await mine(user), rules = await readRules(), { amount, why } = await advanceState(c.id, rules);
  if (why) throw new HttpError(400, why);
  if (!(await db.helperBank.findUnique({ where: { companionId: c.id } }))) throw new HttpError(400, "Please add your bank or UPI details first.");
  try { await db.payout.create({ data: { companionId: c.id, kind: "ADVANCE", amount, upTo: istDate(), madeBy: user.name, advanceKey: `${c.id}:${monthOf(istDate())}` } }); }
  catch (e) { if (taken(e)) throw new HttpError(409, "You have already asked this month."); throw e; }
  await notifyOps(`${user.name} asks for an advance of ${money(amount, "INR")}. It is waiting under Payouts.`);
  return { amount };
}

/** Ticked off after the money was sent from the bank. The app itself moves no money. */
export async function markSent(staff: User, id: string, reference: string) {
  const done = await db.payout.updateMany({ where: { id, status: "READY" }, data: { status: "SENT", reference, sentBy: staff.name, sentAt: new Date() } });
  if (!done.count) throw new HttpError(409, "This payout is already ticked off.");
  const p = await db.payout.findUniqueOrThrow({ where: { id }, include: { companion: { include: { user: true, bank: true } } } });
  await notifyOther(contactOf(p.companion.user), `${money(p.amount, "INR")} is on its way to you (${p.companion.bank?.hint ?? "your account"}), ${p.kind === "ADVANCE" ? "as an advance on this month" : `for work up to ${fmtDate(new Date(`${p.upTo}T12:00:00+05:30`))}`}. Reference: ${reference}.`);
}
