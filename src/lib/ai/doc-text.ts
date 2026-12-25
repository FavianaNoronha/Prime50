// Works out what a paper is from its text alone, without any AI. It copies printed values and never guesses.
import type { DocType } from "../doc-rules";
import type { ExtractedMed } from "./debrief-types";
import { extractMeds } from "./extract";
import { parseDate } from "./when";

const KINDS: [DocType, RegExp][] = [
  ["DISCHARGE", /discharge (summary|card)|date of discharge/i],
  ["INSURANCE", /policy (no|number|schedule)|sum insured|mediclaim|health insurance|\btpa\b/i],
  ["SCAN", /\b(mri|ct scan|x-?ray|ultrasound|sonography|echocardiogra|radiolog)/i],
  ["LAB_REPORT", /haemoglobin|hemoglobin|hba1c|biological ref|reference (range|interval)|fasting (blood )?(sugar|glucose)|lipid profile|creatinine|\bmg\/dl\b/i],
  ["PRESCRIPTION", /\brx\b|prescription|\btab\.?\b|\b[01]-[01]-[01]\b/i],
  ["PENSION_BANK", /pension|passbook|account statement|life certificate/i],
  ["PROPERTY_LEGAL", /sale deed|power of attorney|\bwill and testament\b|property tax/i],
  ["ID", /aadhaar|unique identification|election commission|permanent account number|passport no/i],
  ["BILL", /\b(invoice|receipt|bill no|amount paid|gst(in)?)\b/i],
];
const NAMES: Record<DocType, string> = {
  DISCHARGE: "Discharge summary", INSURANCE: "Health insurance", SCAN: "Scan report", LAB_REPORT: "Lab report", PRESCRIPTION: "Prescription", PENSION_BANK: "Pension or bank paper",
  PROPERTY_LEGAL: "Legal paper", ID: "ID card", BILL: "Bill", HOSPITAL_LIST: "Hospital list", CONSENT: "Consent", OTHER: "Paper",
};

export function classifyText(text: string): { docType: DocType; title: string; person: string; finding: string; expiresOn: string | null; meds: ExtractedMed[] } {
  const docType = KINDS.find(([, r]) => r.test(text))?.[0] ?? "OTHER";
  const sugar = text.match(/fasting (?:blood |plasma )?(?:sugar|glucose)[^\d\n]{0,40}(\d{2,3})(?!\d)/i), a1c = text.match(/hba1c[^\d\n]{0,30}(\d{1,2}(?:\.\d)?)\s*%/i);
  const until = text.match(/(?:valid (?:till|until|upto|up to)|expiry(?: date)?|expires(?: on)?|renewal date)\s*[:\-]?\s*([^\n]{6,24})/i);
  const expiresOn = until ? parseDate(until[1]) : null;
  return {
    docType, title: NAMES[docType], expiresOn,
    person: text.match(/(?:patient(?:'s)? name|name of (?:the )?(?:patient|insured)|insured name)\s*[:\-]?\s*((?:mrs?\.?|ms\.?|dr\.?|smt\.?|shri)?\s*[A-Z][A-Za-z. ]{2,40}?)(?=\s{2,}|\n|,| age| sex|$)/i)?.[1]?.trim() ?? "",
    finding: docType === "LAB_REPORT" ? (sugar ? `fasting sugar is ${sugar[1]} mg/dL` : a1c ? `HbA1c is ${a1c[1]}%` : "") : "",
    meds: docType === "PRESCRIPTION" || docType === "DISCHARGE" ? extractMeds(text).map((m) => ({ ...m, change: m.change === "STOPPED" ? "STOPPED" : "NEW", note: undefined })) : [],
  };
}
