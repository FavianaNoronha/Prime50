import "server-only";
import { redirect } from "next/navigation";
import type { User } from "@prisma/client";
import { HttpError, requireUser } from "./api";
import { requirePage } from "./auth";
import { db } from "./db";
import { AREAS, isOwner, mayOpen, type Area } from "./staff-rules";

/** For pages of the back office. Someone without this area goes back to the overview. */
export async function staffPage(...areas: Area[]) {
  const user = await requirePage("ADMIN");
  if (areas.length && !areas.some((a) => mayOpen(user, a))) redirect("/admin");
  return user;
}
/** For API routes of the back office. */
export async function requireStaff(...areas: Area[]) {
  const user = await requireUser("ADMIN");
  if (areas.length && !areas.some((a) => mayOpen(user, a))) throw new HttpError(403, `This needs access to ${areas.map((a) => AREAS[a].name).join(" or ")}. Please ask the person who runs your team.`);
  return user;
}
export async function requireOwner() {
  const user = await requireUser("ADMIN");
  if (!isOwner(user)) throw new HttpError(403, "Only someone with access to everything can change this.");
  return user;
}

/** Writes down who opened whose private records. The same look within an hour is written once. */
export async function noteLook(staff: User, area: Area, what: string, aboutId: string) {
  if (staff.role !== "ADMIN") return;
  if (await db.staffLook.findFirst({ where: { staffId: staff.id, what, aboutId, createdAt: { gt: new Date(Date.now() - 3600_000) } } })) return;
  await db.staffLook.create({ data: { staffId: staff.id, staffName: staff.name, area, what, aboutId } });
}
