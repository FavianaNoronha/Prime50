import type { MedSlot } from "@prisma/client";

export interface ExtractedVitals { systolic?: number; diastolic?: number; bloodSugar?: number; pulse?: number }
export interface ExtractedMed { name: string; dosage: string; slots: MedSlot[]; change: "NEW" | "CHANGED" | "CONTINUED" | "STOPPED"; note?: string }
export interface Debrief {
  summary_en: string;
  language_detected: string;
  vitals: ExtractedVitals;
  medications: ExtractedMed[];
  red_flags: string[];
  next_follow_up_date: string | null; // YYYY-MM-DD
}
