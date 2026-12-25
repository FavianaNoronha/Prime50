import "server-only";
import type { MedSlot, Prisma, User } from "@prisma/client";
import { z } from "zod";
import { assertParent } from "./access";
import { HttpError } from "./api";
import type { ExtractedMed } from "./ai/debrief-types";
import { db } from "./db";
import { firstName, parseJson } from "./format";
import { notifyFamily } from "./notifications";

/** Puts one checked medicine change on the member's list. Only called after a person has approved it. */
export async function applyMedicine(tx: Prisma.TransactionClient, parentId: string, m: ExtractedMed, from: { reportId?: string; newNote: string }) {
  const active = await tx.medication.findMany({ where: { parentId, isActive: true } });
  const mine = active.filter((x) => x.name.toLowerCase() === m.name.toLowerCase());
  if (m.change === "STOPPED") {
    await tx.medication.updateMany({ where: { id: { in: mine.map((x) => x.id) } }, data: { isActive: false } });
    return;
  }
  const changed = m.change !== "CONTINUED";
  await tx.medication.updateMany({ where: { id: { in: mine.filter((x) => !m.slots.includes(x.scheduleSlot)).map((x) => x.id) } }, data: { isActive: false } });
  for (const slot of m.slots) {
    const same = mine.find((x) => x.scheduleSlot === slot);
    const data = { dosage: m.dosage, isRecentlyChanged: changed, changeNote: changed ? m.note || (m.change === "NEW" ? from.newNote : `Now ${m.dosage}`) : null, sourceReportId: from.reportId };
    if (same) await tx.medication.update({ where: { id: same.id }, data });
    else await tx.medication.create({ data: { ...data, parentId, name: m.name, scheduleSlot: slot, instructions: m.change === "NEW" ? m.note : undefined } });
  }
}

/** Queues medicines read from a document. Ones that match the current list are left out: there is nothing to decide. */
export async function proposeMedicines(parentId: string, docId: string, meds: ExtractedMed[]) {
  const active = await db.medication.findMany({ where: { parentId, isActive: true } });
  const flat = (s: string) => s.toLowerCase().replace(/\s+/g, "");
  let n = 0;
  for (const m of meds) {
    const mine = active.filter((x) => x.name.toLowerCase() === m.name.toLowerCase());
    const same = mine.length > 0 && mine.every((x) => flat(x.dosage) === flat(m.dosage)) && (!m.slots.length || (m.slots.length === mine.length && mine.every((x) => m.slots.includes(x.scheduleSlot))));
    if (m.change === "STOPPED" ? !mine.length : same) continue;
    const change = m.change === "STOPPED" ? "STOPPED" : mine.length ? "CHANGED" : "NEW";
    const was = mine.length ? `Now ${[...new Set(mine.map((x) => x.dosage))].join(" and ")} on your list` : null;
    await db.medProposal.create({ data: { parentId, docId, name: m.name, dosage: m.dosage, slotsJson: JSON.stringify(m.slots), change, note: was } });
    n++;
  }
  return n;
}

export const decisionSchema = z.object({
  approve: z.boolean(),
  dosage: z.string().trim().min(1, "every medicine needs a dose").max(60).optional(),
  slots: z.array(z.enum(["MORNING", "AFTERNOON", "EVENING"])).optional(),
});

/** The family, or a companion who is looking after this member, says yes or no. */
export async function decideProposal(user: User, id: string, d: z.infer<typeof decisionSchema>) {
  const p = await db.medProposal.findUnique({ where: { id }, include: { parent: true } });
  if (!p) throw new HttpError(404, "That suggestion is gone.");
  if (user.role === "COMPANION") {
    const theirs = await db.booking.findFirst({ where: { parentId: p.parentId, companion: { userId: user.id }, status: { in: ["IN_PROGRESS", "COMPLETED"] } } });
    if (!theirs) throw new HttpError(403, "You can do this only during your own visit with this member.");
  } else await assertParent(user, p.parentId);
  const slots = d.slots ?? parseJson<MedSlot[]>(p.slotsJson, []);
  if (d.approve && p.change !== "STOPPED" && !slots.length) throw new HttpError(400, "Please choose when it is taken.");
  await db.$transaction(async (tx) => {
    const done = await tx.medProposal.updateMany({ where: { id, status: "PENDING" }, data: { status: d.approve ? "APPROVED" : "DECLINED", decidedBy: user.name, decidedAt: new Date() } });
    if (!done.count) throw new HttpError(409, "Someone has already answered this.");
    if (d.approve) await applyMedicine(tx, p.parentId, { name: p.name, dosage: d.dosage ?? p.dosage, slots, change: p.change as ExtractedMed["change"] }, { newNote: "New from a prescription you sent" });
  });
  if (d.approve) await notifyFamily(p.parent, `${user.name} approved a medicine change for ${firstName(p.parent.fullName)}: ${p.name} ${p.change === "STOPPED" ? "stopped" : d.dosage ?? p.dosage}.`);
  return { status: d.approve ? "APPROVED" : "DECLINED" };
}
