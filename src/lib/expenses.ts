import { BRAND } from "@/lib/catalog";
import "server-only";
import type { User } from "@prisma/client";
import { assertParent } from "./access";
import { HttpError } from "./api";
import { db } from "./db";
import { firstName, money } from "./format";
import { notifyFamily } from "./notifications";
import { SPEND_CAP_INR } from "./rides";
import { removeUpload, saveUpload } from "./storage";

const theirs = async (user: User, bookingId: string) => {
  const b = await db.booking.findFirst({ where: { id: bookingId, companion: { userId: user.id } }, include: { parent: true } });
  if (!b) throw new HttpError(403, "That visit is not yours.");
  return b;
};

/** A companion writes down what they paid for, during the visit or while finishing the report. */
export async function addExpense(user: User, bookingId: string, d: { what: string; amountInr: number }, receipt: File | null) {
  const b = await theirs(user, bookingId);
  if (!["IN_PROGRESS", "COMPLETED"].includes(b.status)) throw new HttpError(400, "You can add spending from check-in until the report is sent.");
  if (!receipt) throw new HttpError(400, "Please add a photo of the receipt. For a cab or auto, a screenshot of the finished trip is fine.");
  const spent = (await db.visitExpense.aggregate({ where: { bookingId }, _sum: { amountInr: true } }))._sum.amountInr ?? 0;
  if (spent + d.amountInr > SPEND_CAP_INR) throw new HttpError(400, `You can spend up to ${money(SPEND_CAP_INR, "INR")} on a visit, and ${money(spent, "INR")} is already on the list. Please ask the family to pay the shop or driver directly.`);
  const receiptUrl = await saveUpload(receipt);
  const e = await db.visitExpense.create({ data: { ...d, bookingId, parentId: b.parentId, receiptUrl, addedBy: user.name } });
  await notifyFamily(b.parent, `${user.name} paid ${money(d.amountInr, "INR")} for ${firstName(b.parent.fullName)}: ${d.what}. The receipt is in ${BRAND}.`, bookingId);
  return e;
}

/** A companion can take back a mistake, until the family has paid. */
export async function removeExpense(user: User, id: string) {
  const e = await db.visitExpense.findUnique({ where: { id } });
  if (!e) throw new HttpError(404, "That entry is gone already.");
  const b = await theirs(user, e.bookingId);
  if (b.status === "REPORT_SENT") throw new HttpError(400, "The report has been sent, so this can no longer be changed. Please call ops.");
  const gone = await db.visitExpense.deleteMany({ where: { id, paidBackAt: null } });
  if (!gone.count) throw new HttpError(409, "The family has already paid this back, so it stays on the list.");
  if (e.receiptUrl) await removeUpload(e.receiptUrl);
  await notifyFamily(b.parent, `${user.name} removed an entry: ${e.what}, ${money(e.amountInr, "INR")}.`, e.bookingId);
}

/** The family says the companion has the money back. Prime50 does not move it. */
export async function markPaidBack(user: User, id: string, paid: boolean) {
  const e = await db.visitExpense.findUnique({ where: { id } });
  if (!e) throw new HttpError(404, "That entry was not found.");
  await assertParent(user, e.parentId);
  await db.visitExpense.update({ where: { id }, data: { paidBackAt: paid ? new Date() : null, paidBackBy: paid ? user.name : null } });
}
