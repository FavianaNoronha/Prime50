import "server-only";
import QRCode from "qrcode";
import type { ParentProfile } from "@prisma/client";
import { BRAND, CITIES } from "./catalog";

/** Opens the phone dialler with the number filled in. */
export const callQr = (phone: string) => QRCode.toDataURL(`tel:${phone.replace(/[^\d+]/g, "")}`, { margin: 1, width: 480, errorCorrectionLevel: "M", color: { dark: "#1C1712", light: "#FFFFFF" } });

/** The QR holds plain text, not a link, so an ER can read it with no internet and no account. */
export function cardQr(p: Pick<ParentProfile, "fullName" | "memberCardNumber" | "bloodGroup" | "allergies" | "chronicConditions" | "preferredHospital" | "emergencyContactName" | "emergencyContactPhone" | "city">) {
  const text = [
    `${BRAND} EMERGENCY CARD`, p.fullName, `ID ${p.memberCardNumber}`, CITIES[p.city].label,
    `Blood: ${p.bloodGroup ?? "not recorded"}`, `Allergies: ${p.allergies ?? "not recorded"}`,
    `Conditions: ${p.chronicConditions ?? "not recorded"}`, `Hospital: ${p.preferredHospital ?? "not recorded"}`,
    `Call: ${p.emergencyContactName ?? ""} ${p.emergencyContactPhone ?? ""}`,
  ].join("\n");
  return QRCode.toDataURL(text, { margin: 1, width: 360, errorCorrectionLevel: "M", color: { dark: "#0A4D44", light: "#FFFFFF" } });
}
