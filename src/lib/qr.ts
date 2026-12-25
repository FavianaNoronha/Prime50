import "server-only";
import QRCode from "qrcode";
import type { ParentProfile } from "@prisma/client";
import { BRAND, CITIES } from "./catalog";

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
