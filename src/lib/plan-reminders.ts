import "server-only";
import { plan } from "./catalog";
import { db } from "./db";
import { fmtDate } from "./format";
import { notifyPayer } from "./notifications";

export const RENEW_DAYS = 5;
/** Plans do not renew by themselves, so the payer hears once, a few days before one ends. */
export async function remindRenewals(now = new Date()) {
  const soon = await db.subscription.findMany({ where: { status: "ACTIVE", remindedAt: null, planTier: { not: "RECOVERY_30" }, renewsAt: { gt: now, lt: new Date(now.getTime() + RENEW_DAYS * 86400_000) } } });
  let sent = 0;
  for (const s of soon) {
    if (!(await db.subscription.updateMany({ where: { id: s.id, remindedAt: null }, data: { remindedAt: now } })).count) continue;
    await notifyPayer(s.payerId, `Your ${plan(s.planTier)!.name} plan ends on ${fmtDate(s.renewsAt)}. It does not renew by itself, and nothing will be charged. To keep it, open Plan and choose Renew.`);
    sent++;
  }
  return sent;
}
