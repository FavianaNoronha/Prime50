import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import type { ParentProfile, User } from "@prisma/client";
import { db } from "./db";
import { HttpError } from "./api";
import { mayOpen } from "./staff-rules";

/** Which member profiles a user may open. Every member-data route goes through here. */
export const parentScope = (user: User) =>
  user.role === "ADMIN" ? (mayOpen(user, "CUSTOMERS") ? {} : { id: "none" }) : user.role === "PARENT" ? { userId: user.id } : user.role === "PAYER" ? { payerId: user.id } : { id: "none" };

export const parentsFor = (user: User) =>
  db.parentProfile.findMany({ where: parentScope(user), orderBy: { createdAt: "asc" } });

export async function assertParent(user: User, parentId: string) {
  const parent = await db.parentProfile.findFirst({ where: { AND: [{ id: parentId }, parentScope(user)] } });
  if (!parent) throw new HttpError(403, "That member is not on your account.");
  return parent;
}

/** The member currently selected in the dashboard. Falls back to the first one. */
export const currentParent = cache(async (user: User): Promise<{ parents: ParentProfile[]; parent: ParentProfile | null }> => {
  const parents = await parentsFor(user);
  const chosen = (await cookies()).get("p50_parent")?.value;
  return { parents, parent: parents.find((p) => p.id === chosen) ?? parents[0] ?? null };
});
