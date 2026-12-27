import { describe, expect, it } from "vitest";
import { dueText, replyBy, URGENT_TOPIC } from "@/lib/case-rules";
import { LESSONS } from "@/lib/lessons";
import { ANSWERS } from "@/lib/lesson-answers";
import { showPhone, toPhone } from "@/lib/phone";
import { isOwner, mayOpen } from "@/lib/staff-rules";
import { isAccount, isIfsc, isUpi, policeOk, policeSoon, worksAt } from "@/lib/work-rules";

const ist = (s: string) => new Date(`${s}:00+05:30`);

it("reads an Indian mobile number however it is typed", () => {
  for (const t of ["9876543210", "98765 43210", "+91 98765-43210", "09876543210", "919876543210"]) expect(toPhone(t), t).toBe("+919876543210");
  for (const t of ["", "12345", "1234567890", "hello", "98765432101234567"]) expect(toPhone(t), t).toBeNull();
  expect(showPhone("+919876543210")).toMatch(/98765 ?43210/);
});

describe("when a helper works", () => {
  const h = { workDays: "1,2,3,4,5", workFrom: 540, workTo: 1080 }, at = (s: string, durationMin = 180) => ({ scheduledAt: ist(s), durationMin });
  it("keeps to days, hours and leave, in Indian time", () => {
    expect(worksAt(h, [], at("2027-01-04T09:00"))).toBe(true); // Monday
    expect(worksAt(h, [], at("2027-01-04T08:30"))).toBe(false);
    expect(worksAt(h, [], at("2027-01-04T15:00"))).toBe(true);
    expect(worksAt(h, [], at("2027-01-04T15:30"))).toBe(false);
    expect(worksAt(h, [], at("2027-01-03T10:00"))).toBe(false); // Sunday
    expect(worksAt(h, [{ fromDay: "2027-01-04", toDay: "2027-01-04" }], at("2027-01-04T10:00"))).toBe(false);
    expect(worksAt({ workDays: "0,1,2,3,4,5,6", workFrom: 0, workTo: 1440 }, [], at("2027-01-04T23:00"))).toBe(true);
  });
  it("wants a new police check after a year", () => {
    const now = ist("2027-01-04T09:00");
    const c = (at: string | null, until: string | null = null, policeVerified = true) => ({ policeVerified, policeVerifiedAt: at ? ist(at) : null, policeExpiresAt: until ? ist(until) : null });
    expect([c(null), c("2026-01-01T09:00"), c("2026-06-01T09:00"), c("2026-06-01T09:00", "2027-01-03T09:00"), c("2025-06-01T09:00", "2027-06-01T09:00"), c("2026-06-01T09:00", null, false)].map((x) => policeOk(x, now))).toEqual([false, false, true, false, true, false]);
    expect([policeSoon(c("2026-01-20T09:00"), now), policeSoon(c("2026-06-01T09:00"), now), policeSoon(c("2025-01-20T09:00"), now)]).toEqual([true, false, false]);
  });
  it("checks the shape of payout details", () => {
    expect([isUpi("asha@okbank"), isIfsc("SBIN0001234"), isAccount("123456789012")]).toEqual([true, true, true]);
    expect([isUpi("asha"), isIfsc("SBIN1001234"), isAccount("12345")]).toEqual([false, false, false]);
  });
});

it("promises a same-day answer before five, and the next morning after", () => {
  const due = (s: string, topic = "Something else") => replyBy(ist(s), topic).getTime();
  expect(due("2027-01-04T10:00")).toBe(ist("2027-01-04T20:00").getTime());
  expect(due("2027-01-04T16:59")).toBe(ist("2027-01-04T20:00").getTime());
  expect(due("2027-01-04T17:00")).toBe(ist("2027-01-05T11:00").getTime());
  expect(due("2027-01-04T23:30", URGENT_TOPIC)).toBe(ist("2027-01-05T00:30").getTime());
  expect(dueText(ist("2027-01-04T20:00"))).toMatch(/8:00/);
});

it("gives staff only their own area", () => {
  const all = { role: "ADMIN" as const, staffAreas: null }, one = { role: "ADMIN" as const, staffAreas: "HELPERS" };
  expect([mayOpen(all, "MONEY"), isOwner(all), mayOpen(one, "HELPERS"), mayOpen(one, "CUSTOMERS"), isOwner(one)]).toEqual([true, true, true, false, false]);
  expect(mayOpen({ role: "PAYER", staffAreas: null }, "CUSTOMERS")).toBe(false);
});

it("has one right answer for every lesson question", () => {
  expect(Object.keys(ANSWERS).sort()).toEqual(LESSONS.map((l) => l.id).sort());
  for (const l of LESSONS) { expect(ANSWERS[l.id]).toHaveLength(l.ask.length); l.ask.forEach((a, i) => expect(a.options[ANSWERS[l.id][i]], l.id).toBeTruthy()); }
});
