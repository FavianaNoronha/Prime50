// Which records each member of our staff may open. No database access, so the menu can use it too.
import type { User } from "@prisma/client";

export const AREAS = {
  CUSTOMERS: { name: "Customers", what: "Families, members, visits, health papers, SOS and complaints from families." },
  HELPERS: { name: "Helpers", what: "Applications, identity papers, training and complaints from helpers." },
  MONEY: { name: "Money and business", what: "Payouts, bank details, refunds and company accounts." },
} as const;
export type Area = keyof typeof AREAS;
export const AREA_KEYS = Object.keys(AREAS) as [Area, ...Area[]];
type Staff = Pick<User, "role"> & { staffAreas?: string | null };
/** Empty means everything, which is how the first administrator starts. */
export const mayOpen = (u: Staff, area: Area) => u.role === "ADMIN" && (!u.staffAreas || u.staffAreas.split(",").includes(area));
export const isOwner = (u: Staff) => u.role === "ADMIN" && !u.staffAreas;
