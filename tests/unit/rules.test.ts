// Business rules with no server and no database. The numbers match the test list in the build plan.
import { describe, expect, it } from "vitest";
import type { BookingStatus, City } from "@prisma/client";
import { analyzeScam } from "@/lib/ai/scam";
import { benefitProblem } from "@/lib/benefits";
import { canMove, canReview } from "@/lib/booking-state";
import { PLANS, discounted } from "@/lib/catalog";
import { rankCompanions } from "@/lib/match";
import { cardNumber, checkEligibility } from "@/lib/membership";
import { meanRating, needsFollowUp, overallFromAxes } from "@/lib/review-rules";
import { baseline, measureSpeech, voiceTrend } from "@/lib/wellness";

describe("1. eligibility starts at 50", () => {
  it("rejects 49 and accepts 50 and 74", () => {
    expect(checkEligibility(49)).toMatchObject({ eligible: false, yearsToGo: 1 });
    expect(checkEligibility(50)?.eligible).toBe(true);
    expect(checkEligibility("74")?.eligible).toBe(true);
  });
  it("counts from the birthday itself", () => {
    const now = new Date("2026-12-26T06:00:00Z");
    expect(checkEligibility("1976-12-26", now)).toMatchObject({ age: 50, eligible: true });
    expect(checkEligibility("1976-12-27", now)).toMatchObject({ age: 49, eligible: false });
    expect(checkEligibility("not a date")).toBeNull();
  });
  it("makes card numbers as P50-CITY-NUMBER", () => {
    const cities: City[] = ["SOUTH_GOA_MARGAO", "MNG_CENTRAL", "UDUPI", "HYD_GACHIBOWLI"];
    expect(cities.map((c) => cardNumber(c, 1042))).toEqual(["P50-GOA-1042", "P50-MNG-1042", "P50-UDP-1042", "P50-HYD-1042"]);
  });
});

describe("2. prices and employer codes", () => {
  it("has the launch prices in both currencies", () => {
    const p = Object.fromEntries(PLANS.map((x) => [x.id, [x.inr, x.usd]]));
    expect(p).toMatchObject({ PAY_PER_VISIT: [999, 15], ESSENTIAL: [3499, 45], COMPLETE: [6999, 89] });
  });
  const code = { companyName: "Infosys", isActive: true, expiresAt: null, seatsUsed: 12, seatsTotal: 50 };
  it("takes 25% off", () => {
    expect([999, 3499, 6999].map((n) => discounted(n, 25))).toEqual([749, 2624, 5249]);
    expect(benefitProblem(code, false)).toBeNull();
  });
  it("rejects expired, switched-off and full codes", () => {
    expect(benefitProblem({ ...code, expiresAt: new Date(Date.now() - 1000) }, false)).toMatch(/expired/);
    expect(benefitProblem({ ...code, isActive: false }, false)).toMatch(/not valid/);
    expect(benefitProblem({ ...code, seatsUsed: 50 }, false)).toMatch(/seats are in use/);
    expect(benefitProblem({ ...code, seatsUsed: 50 }, true)).toBeNull(); // already holds a seat
  });
});

describe("3. scam shield", () => {
  it.each([
    ["Your Aadhaar parcel is seized — join Skype digital arrest", "HIGH"],
    ["Click bit.ly/kyc-update-bank", "HIGH"],
    ["Your electricity bill reminder from official portal", "LOW"],
  ])("%s is %s", (text, level) => { expect(analyzeScam(text).level).toBe(level); });
});

describe("4. voice wellness", () => {
  const NOW = Date.now();
  const clip = (daysAgo: number, avgPauseSec: number) => ({ speechRateWpm: 105, avgPauseSec, recordedAt: new Date(NOW - daysAgo * 86400_000) });
  const steady = [80, 70, 60, 50, 40, 30, 20].map((d) => clip(d, 0.6));
  it("averages only the last 90 days", () => {
    const b = baseline([clip(200, 5), clip(91, 5), ...steady], new Date(NOW))!;
    expect(b.clips).toBe(7);
    expect(b.avgPauseSec).toBeCloseTo(0.6);
    expect(baseline([clip(3, 1), clip(2, 1)], new Date(NOW))).toBeNull();
  });
  it("raises pauses that stay more than 15% longer", () => {
    const t = voiceTrend([...steady, clip(12, 0.74), clip(8, 0.75), clip(4, 0.76), clip(0, 0.75)]);
    expect(t.state).toBe("SHIFT");
    expect(t.pausePct).toBeGreaterThan(15);
  });
  it("stays quiet for one bad day, a small change or too little to go on", () => {
    expect(voiceTrend([...steady, clip(12, 0.6), clip(8, 0.6), clip(4, 0.61), clip(0, 1.1)]).state).toBe("STEADY");
    expect(voiceTrend([...steady, clip(12, 0.66), clip(6, 0.66), clip(0, 0.66)]).state).toBe("STEADY");
    expect(voiceTrend([clip(1, 0.9), clip(0, 0.9)]).state).toBe("LEARNING");
  });
  it("never names or hints at an illness", () => {
    const all = [voiceTrend([]), voiceTrend([...steady, clip(12, 0.6), clip(6, 0.6), clip(0, 0.6)]), voiceTrend([...steady, clip(12, 0.9), clip(6, 0.9), clip(0, 0.9)])];
    expect(all.map((t) => t.state)).toEqual(["LEARNING", "STEADY", "SHIFT"]);
    for (const t of all) expect(`${t.headline} ${t.advice}`).not.toMatch(/dementia|alzheimer|parkinson|cognitive|decline|impair|disease|disorder|diagnos|symptom|depress|stroke|risk/i);
  });
  it("measures pace in any script, and ignores clips that are too short", () => {
    expect(measureSpeech("गणेश चतुर्थी की सुबह आई पातोळ्यो बनाती थी और हम", 6, 0.6)?.speechRateWpm).toBe(100);
    expect(measureSpeech("too short", 60, 1)).toBeNull();
  });
});

describe("5. reviews and matching", () => {
  it("recounts the rating from the reviews", () => {
    expect(overallFromAxes({ punctuality: 2, empathy: 4, navigation: 3, reportClarity: 3, communication: 2 })).toBe(2.8);
    expect(meanRating([5, 4, 2])).toBe(3.7);
    expect(meanRating([])).toBe(0);
    expect([needsFollowUp(3), needsFollowUp(3.2), needsFollowUp(5, "NOT_COMFORTABLE")]).toEqual([true, false, true]);
  });
  it("puts favourites first and leaves out do-not-match", () => {
    const c = (id: string, city: City, languages: string, rating: number) => ({ id, city, languages, rating, tier: "CARE_COMPANION" as const, penaltyFlags: 0 });
    const all = [c("near", "MNG_CENTRAL", "Konkani, English", 4.9), c("fav", "UDUPI", "Tulu", 4), c("no", "MNG_CENTRAL", "Konkani, English", 5), c("far", "SOUTH_GOA_MARGAO", "Konkani", 5)];
    const ids = rankCompanions({ city: "MNG_CENTRAL", languages: "Konkani, English" }, all, [{ companionId: "fav", preference: "FAVORITE" }, { companionId: "no", preference: "DO_NOT_MATCH" }]).map((x) => x.c.id);
    expect(ids).toEqual(expect.arrayContaining(["fav", "near"]));
    expect(ids[0]).toBe("fav");
    expect(ids).not.toContain("no");
  });
});

describe("7. a visit moves one step at a time", () => {
  it("allows the normal path and nothing shorter", () => {
    const path: BookingStatus[] = ["PENDING", "ASSIGNED", "IN_PROGRESS", "COMPLETED", "REPORT_SENT"];
    for (let i = 1; i < path.length; i++) expect(canMove(path[i - 1], path[i]), `${path[i - 1]} to ${path[i]}`).toBe(true);
    expect(canMove("PENDING", "REPORT_SENT")).toBe(false);
    expect(canMove("ASSIGNED", "COMPLETED")).toBe(false);
    expect(canMove("CANCELLED", "ASSIGNED")).toBe(false);
  });
  it("lets only finished visits be reviewed", () => { expect((["PENDING", "ASSIGNED", "IN_PROGRESS", "CANCELLED"] as const).some(canReview)).toBe(false); });
});
