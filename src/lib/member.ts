import "server-only";
import type { ParentProfile, User } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { currentParent } from "./access";
import { requirePage } from "./auth";
import { service } from "./catalog";
import { db } from "./db";
import { firstName } from "./format";
import { toMedView } from "./meds";
import type { SeniorProps } from "@/components/SeniorHome";

/** For every dashboard page: the signed-in person, their members and the one selected. */
export const memberContext = cache(async () => {
  const user = await requirePage("PAYER", "PARENT");
  return { user, ...(await currentParent(user)) };
});

export async function withParent() {
  const ctx = await memberContext();
  if (!ctx.parent) redirect("/dashboard/members/new");
  return { ...ctx, parent: ctx.parent };
}

export const nextVisit = (parentId: string) =>
  db.booking.findFirst({
    where: { parentId, status: { in: ["PENDING", "ASSIGNED", "EN_ROUTE", "IN_PROGRESS"] } }, orderBy: { scheduledAt: "asc" },
    include: { companion: { include: { user: true } } },
  });

export async function seniorProps(user: User, parent: ParentProfile): Promise<SeniorProps> {
  const [b, meds] = await Promise.all([nextVisit(parent.id), db.medication.findMany({ where: { parentId: parent.id, isActive: true }, orderBy: { name: "asc" } })]);
  return {
    parentId: parent.id, name: firstName(parent.fullName), meds: meds.map(toMedView), contactName: parent.emergencyContactName, contactPhone: parent.emergencyContactPhone,
    visit: b && {
      id: b.id, when: b.scheduledAt.toISOString(), where: b.hospitalOrLocation, service: service(b.serviceType).name, status: b.status,
      companion: b.companion && { name: b.companion.user.name, phone: b.companion.user.phone, qualification: b.companion.qualification },
    },
  };
}
