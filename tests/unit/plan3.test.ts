// The third build plan's rules, without a server or database.
import { describe, expect, it } from "vitest";
import { classifyText } from "@/lib/ai/doc-text";
import { amountDue, cancelOutcome, graceApplies, overtimePrice, rescheduleProblem, timingBand, type CancelInput } from "@/lib/booking-rules";
import { nextRung } from "@/lib/chai-ladder";
import { tierCan, tooClose } from "@/lib/dispatch-rules";
import { expiry, hasFullId, maskIds, reminderDue } from "@/lib/doc-rules";
import { findCode, parseInbound } from "@/lib/whatsapp-inbound";

const now = new Date("2027-01-10T10:00:00+05:30");
const inHours = (h: number) => new Date(now.getTime() + h * 3600_000);
const visit = (h: number, extra: Partial<CancelInput> = {}): CancelInput => ({ status: "ASSIGNED", scheduledAt: inHours(h), hasCompanion: true, price: 1000, currency: "INR", paymentStatus: "PAID", goodwillUsed: 0, helper: { visit: 450, travel: 60, late: 225, lateHours: 12 }, ...extra });

describe("19. cancellation bands", () => {
  it("more than 4 hours: everything back, nothing to the companion", () => {
    expect(cancelOutcome(visit(4.01), undefined, now)).toMatchObject({ reason: "USER_EARLY", fee: 0, refund: 1000, payoutInr: 225, travelInr: 0 });
    expect(cancelOutcome(visit(12.1), undefined, now), "early enough for the helper too").toMatchObject({ fee: 0, payoutInr: 0, travelInr: 0 });
    expect(cancelOutcome(visit(9, { paymentStatus: "PLAN_CREDIT" }), undefined, now)).toMatchObject({ creditBack: 1, fee: 0 });
  });
  it("1 to 4 hours: half, and 40% to the companion", () => {
    for (const h of [4, 2, 1]) expect(cancelOutcome(visit(h), undefined, now)).toMatchObject({ reason: "USER_LATE", fee: 500, refund: 500, payoutInr: 225 });
    expect(cancelOutcome(visit(2, { paymentStatus: "PLAN_CREDIT" }), undefined, now).creditBack).toBe(0.5);
  });
  it("under 1 hour or on the way: 75 to 100% is charged, and 75% plus travel to the companion", () => {
    expect(cancelOutcome(visit(0.9), undefined, now)).toMatchObject({ reason: "USER_LAST_MIN", fee: 750, refund: 250, payoutInr: 225, travelInr: 0 });
    expect(cancelOutcome(visit(6, { status: "EN_ROUTE" }), undefined, now)).toMatchObject({ reason: "USER_LAST_MIN", fee: 1000, refund: 0 });
    expect(timingBand("ASSIGNED", inHours(-1), now)).toBe("USER_LAST_MIN");
  });
  it("a medical emergency is free at any time, and we carry the travel", () => {
    for (const h of [9, 2, 0.2]) expect(cancelOutcome(visit(h), "MEDICAL_EMERGENCY_WAIVER", now)).toMatchObject({ fee: 0, refund: 1000 });
    expect(cancelOutcome(visit(0.2, { status: "EN_ROUTE" }), "MEDICAL_EMERGENCY_WAIVER", now)).toMatchObject({ fee: 0, travelInr: 60 });
  });
  it("a no-show costs the family nothing", () => expect(cancelOutcome(visit(-1), "COMPANION_NO_SHOW", now)).toMatchObject({ fee: 0, refund: 1000, payoutInr: 0 }));
  it("an unpaid late cancellation is owed, not refunded", () => {
    const o = cancelOutcome(visit(2, { paymentStatus: "PAY_LATER" }), undefined, now);
    expect(o).toMatchObject({ fee: 500, refund: 0, paymentStatus: "PAY_LATER" });
    expect(amountDue({ status: "CANCELLED", paymentStatus: "PAY_LATER", priceAmount: 1000, feeAmount: 500, addOnAmount: 0, addOnPaid: 0 })).toBe(500);
  });
});

it("a visit moves once, and only until 2 hours before", () => {
  const b = { status: "ASSIGNED" as const, scheduledAt: inHours(2.1), rescheduledCount: 0 };
  expect(rescheduleProblem(b, now)).toBeNull();
  expect(rescheduleProblem({ ...b, scheduledAt: inHours(2) }, now)).toMatch(/2 hours/);
  expect(rescheduleProblem({ ...b, rescheduledCount: 1 }, now)).toMatch(/once/);
});
it("extra time and payment grace", () => {
  expect([overtimePrice("INR", 250, "ESSENTIAL"), overtimePrice("INR", 250), overtimePrice("INR", 250, "COMPLETE")]).toEqual([250, 250, 0]);
  expect([graceApplies("OPD_ESCORT", true), graceApplies("OPD_ESCORT", false), graceApplies("LIFE_ADMIN_ERRAND", true)]).toEqual([true, false, false]);
});

describe("20. dispatch rules", () => {
  it("keeps 60 minutes for travel on both sides", () => {
    const a = { scheduledAt: inHours(0), durationMin: 180 };
    expect(tooClose(a, { scheduledAt: inHours(3.9), durationMin: 60 })).toBe(true);
    expect(tooClose(a, { scheduledAt: inHours(4), durationMin: 60 })).toBe(false);
    expect(tooClose(a, { scheduledAt: inHours(-1.9), durationMin: 60 })).toBe(true);
    expect(tooClose(a, { scheduledAt: inHours(-2), durationMin: 60 })).toBe(false);
  });
  it("sends only people trained for the work", () => {
    expect([tierCan("CLUB_HOST", "OPD_ESCORT"), tierCan("CARE_COMPANION", "OPD_ESCORT"), tierCan("CARE_COMPANION", "HOME_NURSING_PHYSIO"), tierCan("LICENSED_NURSE", "HOME_NURSING_PHYSIO"), tierCan("CLUB_HOST", "LIFE_ADMIN_ERRAND")]).toEqual([false, true, false, true, true]);
  });
});

it("the missed-chai ladder climbs one step at a time", () => {
  const at = (h: number, m: number) => h * 60 + m;
  expect(nextRung(at(11, 0), [], null)).toBeNull();
  expect(nextRung(at(11, 5), [], null)).toBe("NUDGE");
  expect(nextRung(at(11, 29), ["NUDGE"], 24)).toBeNull();
  expect(nextRung(at(11, 30), ["NUDGE"], 25)).toBe("OPS");
  expect(nextRung(at(11, 45), ["NUDGE", "OPS"], 15)).toBe("FAMILY");
  expect(nextRung(at(15, 0), ["NUDGE"], 1), "no burst after the server was asleep").toBeNull();
  expect(nextRung(at(15, 0), ["NUDGE", "OPS", "FAMILY"], 60)).toBeNull();
});

describe("documents", () => {
  it("remind once at 30, 7 and 0 days", () => {
    const due = (d: string) => reminderDue(d, "2027-01-10");
    expect([due("2027-02-20"), due("2027-02-09"), due("2027-01-17"), due("2027-01-10"), due("2027-01-05"), due("2026-06-01")]).toEqual([null, 30, 7, 0, 0, null]);
    expect(expiry("2027-01-09", "2027-01-10").state).toBe("expired");
  });
  it("hide a full Aadhaar number and keep the last four digits", () => {
    expect(hasFullId("My number is 2345 6789 0123")).toBe(true);
    expect(maskIds("My number is 2345 6789 0123")).toBe("My number is XXXX XXXX 0123");
    expect(hasFullId("Call +91 90000 10421")).toBe(false);
  });
  it("copy what a paper says without judging it", () => {
    expect(classifyText("KMC Hospital\nPatient Name: Meera Pai\nFasting Blood Sugar 142 mg/dL\nReference range 70-100")).toMatchObject({ docType: "LAB_REPORT", person: "Meera Pai", finding: "fasting sugar is 142 mg/dL", meds: [] });
    expect(classifyText("Star Health. Policy No 123. Sum insured 5 lakh. Valid till 14/03/2027")).toMatchObject({ docType: "INSURANCE", expiresOn: "2027-03-14" });
  });
});

it("WhatsApp messages, captions and codes are read from Meta's format", () => {
  const change = (value: object) => ({ entry: [{ changes: [{ field: "messages", value }] }] });
  expect(parseInbound(change({ messages: [{ id: "a", from: "919800000000", type: "image", image: { id: "m1", caption: "for Mom" } }] })).messages).toEqual([{ id: "a", from: "919800000000", kind: "image", text: "for Mom", mediaId: "m1", filename: null }]);
  expect(parseInbound(change({ statuses: [{ id: "x", status: "read" }] })).statuses).toEqual([{ id: "x", status: "READ", error: null }]);
  expect(parseInbound(null)).toEqual({ messages: [], statuses: [] });
  expect([findCode("Prime50 ABCD2345"), findCode("PRIME50 hello")]).toEqual(["ABCD2345", null]);
});
