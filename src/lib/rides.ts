// How a member travels on a visit. A cab or an auto, the member's own driver, or no ride. A helper's two-wheeler, and a helper driving the member's car, are not choices anywhere.
import type { ServiceType } from "@prisma/client";

export const RIDE_KEYS = ["FAMILY", "HELPER", "OWN_DRIVER", "NONE"] as const;
export const VEHICLE_KEYS = ["CAB", "AUTO"] as const;
export type Ride = (typeof RIDE_KEYS)[number];
export type Vehicle = (typeof VEHICLE_KEYS)[number];
/** What a companion may spend for a member on one visit. Bigger bills are paid by the family directly. */
export const SPEND_CAP_INR = 2000;
const WITH_RIDE: ServiceType[] = ["OPD_ESCORT", "SOCIAL_MOBILITY", "LIFE_ADMIN_ERRAND"];
export const needsRide = (t: ServiceType) => WITH_RIDE.includes(t);
/** What is saved. Without an answer the family books the ride, which is the usual way. */
export function rideFor(t: ServiceType, ride?: Ride, vehicle?: Vehicle): { ride: Ride | null; vehicle: Vehicle | null } {
  if (!needsRide(t)) return { ride: null, vehicle: null };
  const r = ride ?? "FAMILY";
  return { ride: r, vehicle: r === "FAMILY" || r === "HELPER" ? vehicle ?? "CAB" : null };
}
const cap = `₹${SPEND_CAP_INR.toLocaleString("en-IN")}`;
export const RIDES: Record<Ride, { label: string; help: string }> = {
  FAMILY: { label: "The family books and pays", help: "Book it in your own app, even from abroad, or pay the driver at the end." },
  HELPER: { label: "The companion books it", help: `They pay the fare and add the receipt. You pay back exactly that, with nothing added. Their limit is ${cap} a visit for everything they buy.` },
  OWN_DRIVER: { label: "Our own driver takes them", help: "The companion sits with them and does not drive." },
  NONE: { label: "No ride needed", help: "It is at home or a short walk away." },
};
export const VEHICLES: Record<Vehicle, { label: string; help: string }> = {
  CAB: { label: "Cab", help: "Easier to get in and out of. Best for hospital visits, heat and rain." },
  AUTO: { label: "Auto", help: "Only for a short trip of 1 to 3 km, and only if they climb in and out easily." },
};
const word = (v: string | null) => (v === "AUTO" ? "auto" : "cab");
/** One sentence for the family. */
export function rideLine(b: { ride: string | null; vehicle: string | null }) {
  if (b.ride === "FAMILY") return `You book and pay for the ${word(b.vehicle)}.`;
  if (b.ride === "HELPER") return `The companion books the ${word(b.vehicle)}. You pay back the exact fare, with nothing added.`;
  return b.ride === "OWN_DRIVER" ? "Your own driver takes them." : b.ride === "NONE" ? "No ride is needed." : null;
}
/** The same for the companion, as an instruction. */
export function rideTask(b: { ride: string | null; vehicle: string | null }, member: string) {
  if (b.ride === "FAMILY") return `The family books and pays for the ${word(b.vehicle)}. Travel with ${member} from door to door.`;
  if (b.ride === "HELPER") return `Book the ${word(b.vehicle)} from your phone, pay the fare and add a photo of the receipt here. Your limit for this visit is ${cap}.`;
  return b.ride === "OWN_DRIVER" ? `The family's own driver takes you both. Sit with ${member}.` : b.ride === "NONE" ? "No ride is planned. If one is needed after all, ask the family first." : null;
}
export const RIDE_RULE = "Never take a member on a two-wheeler, and never drive a member's car.";
