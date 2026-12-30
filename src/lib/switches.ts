import "server-only";
import { cache } from "react";
import type { City, ServiceType } from "@prisma/client";
import { redirect } from "next/navigation";
import { HttpError } from "./api";
import { SERVICES } from "./catalog";
import { db } from "./db";
import { decide, offered, type ExtraKey, type Switches } from "./features";

/** Everything starts off. The older tests set this to "on", so that parts which are off for now are still checked. */
const fallback = () => process.env.FEATURES_DEFAULT === "on";
const rows = cache(() => db.featureSwitch.findMany());

/** What is on for a member's area. Without an area, what is on everywhere, which is what a visitor sees. */
export const switchesFor = async (area: City | null = null): Promise<Switches> => decide(await rows(), area, fallback());
export const isOn = async (key: ExtraKey, area: City | null = null) => (await switchesFor(area))[key];

/** For pages: a part that is off sends people home. */
export async function pageOn(key: ExtraKey, area: City) {
  if (!(await isOn(key, area))) redirect("/dashboard");
}
/** For API routes: a part that is off does nothing, whoever asks. */
export async function assertOn(key: ExtraKey, area: City | null = null) {
  if (!(await isOn(key, area))) throw new HttpError(404, "This is not switched on yet.");
}
export async function assertOffered(type: ServiceType, area: City) {
  if (!offered(await switchesFor(area), type)) throw new HttpError(400, "We do not offer this kind of visit yet.");
}
export const servicesFor = async (area: City | null = null) => { const on = await switchesFor(area); return SERVICES.filter((s) => offered(on, s.type)); };
