// Shapes the assistant can show inline. Shared by server and browser.
import type { RiskLevel, ServiceType } from "@prisma/client";
import type { MedView } from "../meds";

export type Card =
  | { kind: "chai"; parentName: string; at: string; note: string | null }
  | { kind: "eligibility"; age: number; eligible: boolean }
  | { kind: "companions"; city: string; people: { name: string; qualification: string; languages: string; rating: number; reviewCount: number; favourite: boolean }[] }
  | { kind: "booking_draft"; parentName: string; service: string; when: string; where: string; notes?: string; price: string }
  | { kind: "booking_done"; bookingId: string; parentName: string; service: string; when: string; where: string; payLink: boolean }
  | { kind: "medicines"; parentName: string; meds: MedView[] }
  | { kind: "scam"; level: RiskLevel; headline: string; reasons: string[]; advice: string; callback: boolean }
  | { kind: "vault"; items: { title: string; text: string; bookingId?: string }[] }
  | { kind: "visits"; items: { id: string; title: string; when: string; status: string }[] }
  | { kind: "sos_draft"; parentName: string }
  | { kind: "sos_done"; parentName: string };

export type Pending =
  | { type: "booking"; parentId: string; serviceType: ServiceType; scheduledAt: string; hospitalOrLocation: string; specialNotes?: string }
  | { type: "sos"; parentId: string; reason?: string };

export interface AgentReply {
  conversationId: string;
  text: string;
  cards: Card[];
  pending: Pending["type"] | null;
  tools: string[];
}
