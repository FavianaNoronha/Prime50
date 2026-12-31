import { describe, expect, it } from "vitest";
import { cancelOutcome, type CancelInput } from "@/lib/booking-rules";
import { PAID_BY_TIME, START_RULES as R, allPicks, fullDay, guaranteeFor, keptFor, levelFor, monthDays, payFor, payUpTo, review, rulesSchema, runUpTo, startHours, toNext, weekFrom, type Track } from "@/lib/pay-rules";
import { worksAt } from "@/lib/work-rules";

const t = (p: Partial<Track> = {}): Track => ({ visits: 0, rating: 0, reviews: 0, onTime: 100, timed: 0, runs: [], ...p });
const ist = (s: string) => new Date(`${s}:00+05:30`);
const change = (p: object) => rulesSchema.safeParse({ ...R, ...p }).success;

describe("pay for one visit", () => {
  it("follows the level and the length, with the fixed parts on top", () => {
    expect((["STANDARD", "SILVER", "GOLD", "PLATINUM"] as const).map((l) => payFor(R, "LIFE_ADMIN_ERRAND", l))).toEqual([450, 475, 500, 550]);
    expect(payFor(R, "OPD_ESCORT", "STANDARD")).toBe(675);
    expect(payFor(R, "DIAGNOSTICS_PHARMACY", "SILVER")).toBe(240);
    expect(payFor(R, "EMERGENCY_SUPPORT", "STANDARD")).toBe(1500);
    expect(payFor(R, "HOME_ATTENDANT", "PLATINUM")).toBe(500);
    for (const s of PAID_BY_TIME) expect(payFor(R, s, "GOLD")).toBeGreaterThanOrEqual(payFor(R, s, "STANDARD"));
  });
  it("refuses settings that would be unfair or make no sense", () => {
    expect(change({})).toBe(true);
    expect(change({ levels: { ...R.levels, GOLD: { ...R.levels.GOLD, pay: 400 } } }), "a higher level that pays less").toBe(false);
    expect(change({ levels: { ...R.levels, GOLD: { ...R.levels.GOLD, visits: 10 } } }), "Gold easier than Silver").toBe(false);
    expect(change({ levels: { ...R.levels, STANDARD: { ...R.levels.STANDARD, visits: 5 } } })).toBe(false);
    expect(change({ slots: [{ from: 600, to: 720 }, { from: 700, to: 800 }] }), "slots that overlap").toBe(false);
    expect(change({ payBy: 2 }), "paid before questions close").toBe(false);
    expect(change({ travelInr: Number.NaN })).toBe(false);
  });
  it("pays the helper by their own clock when a visit is cancelled", () => {
    const now = ist("2027-01-05T09:00"), b = (h: number, p: Partial<CancelInput> = {}): CancelInput => ({ status: "ASSIGNED", scheduledAt: new Date(now.getTime() + h * 3600_000), hasCompanion: true, price: 1000, currency: "INR", paymentStatus: "PAID", goodwillUsed: 0, helper: { visit: 675, travel: 60, late: 225, lateHours: 12 }, ...p });
    expect(cancelOutcome(b(11.9), undefined, now)).toMatchObject({ fee: 0, payoutInr: 225, travelInr: 0 });
    expect(cancelOutcome(b(12), undefined, now).payoutInr).toBe(0);
    expect(cancelOutcome(b(20, { status: "EN_ROUTE" }), undefined, now)).toMatchObject({ payoutInr: 225, travelInr: 60 });
    expect(cancelOutcome(b(0, { status: "EN_ROUTE" }), "PARENT_REFUSED_AT_DOOR", now)).toMatchObject({ payoutInr: 675, travelInr: 60 });
    expect(cancelOutcome(b(2), "MEDICAL_EMERGENCY_WAIVER", now)).toMatchObject({ fee: 0, payoutInr: 225 });
    expect(cancelOutcome(b(2, { hasCompanion: false }), undefined, now).payoutInr).toBe(0);
    expect(cancelOutcome(b(2, { helper: { visit: 200, travel: 60, late: 225, lateHours: 12 } }), undefined, now).payoutInr, "never more than the visit").toBe(200);
  });
});

describe("levels", () => {
  const gold = t({ visits: 150, rating: 4.7, reviews: 20, onTime: 97, timed: 100, runs: [3, 4, 9, 1] });
  it("need every mark at once", () => {
    expect(levelFor(R, t())).toBe("STANDARD");
    expect(levelFor(R, t({ visits: 50, rating: 4.6, reviews: 5, onTime: 95, timed: 50 }))).toBe("SILVER");
    expect(levelFor(R, gold)).toBe("GOLD");
    expect(levelFor(R, { ...gold, runs: [3, 4, 2] }), "two families kept").toBe("SILVER");
    expect(levelFor(R, { ...gold, rating: 4.5 })).toBe("STANDARD");
    expect(levelFor(R, { ...gold, onTime: 96 })).toBe("SILVER");
    expect(levelFor(R, t({ visits: 60, rating: 3, reviews: 2 })), "two reviews say little").toBe("SILVER");
    expect(levelFor(R, t({ visits: 400, rating: 4.9, reviews: 90, onTime: 99, timed: 300, runs: Array(6).fill(6) }))).toBe("PLATINUM");
  });
  it("go up by themselves and never down", () => {
    expect(review(R, "STANDARD", gold, false)).toEqual({ level: "GOLD", talk: false });
    expect(review(R, "STANDARD", gold, true).level, "an open complaint waits").toBe("STANDARD");
    expect(review(R, "GOLD", { ...gold, runs: [] }, false), "families left, or a long leave").toEqual({ level: "GOLD", talk: false });
    expect(review(R, "GOLD", { ...gold, rating: 4.2 }, false), "people talk first").toEqual({ level: "GOLD", talk: true });
  });
  it("say what is missing", () => {
    expect(toNext(R, t({ visits: 49 }), "STANDARD")!.need).toEqual(["1 more visit"]);
    expect(toNext(R, { ...gold, visits: 140, runs: [5, 5] }, "SILVER")!.need).toEqual(["10 more visits", "1 more family kept for 3 months"]);
    expect(toNext(R, gold, "SILVER")!.need).toEqual([]);
    expect(toNext(R, gold, "PLATINUM")).toBeNull();
    expect(keptFor(gold, 3)).toBe(3);
    expect(runUpTo(new Set(["2026-11", "2026-12", "2027-01"]), "2027-01")).toBe(3);
    expect(runUpTo(new Set(["2026-10", "2026-12"]), "2026-12")).toBe(1);
  });
});

describe("the month and the working day", () => {
  it("pays out up to the end of last month or last Sunday, by Indian time", () => {
    expect(payUpTo("MONTHLY", ist("2027-01-01T00:10"))).toBe("2026-12-31");
    expect(payUpTo("MONTHLY", ist("2027-03-31T23:50"))).toBe("2027-02-28");
    expect(payUpTo("WEEKLY", ist("2027-01-03T10:00")), "a Sunday is not over yet").toBe("2026-12-27");
    expect(payUpTo("WEEKLY", ist("2027-01-04T00:10"))).toBe("2027-01-03");
    expect([monthDays("2027-02").length, monthDays("2028-02").length]).toEqual([28, 29]);
  });
  it("works out a guaranteed minimum", () => {
    const off = (fromDay: string, toDay = fromDay) => ({ fromDay, toDay });
    expect(guaranteeFor(R, "2027-02", "2026-01-01", [])).toEqual({ least: 18500, off: 0 });
    expect(guaranteeFor(R, "2027-02", "2026-01-01", [off("2027-02-03")]), "the paid day").toEqual({ least: 18500, off: 1 });
    expect(guaranteeFor(R, "2027-02", "2026-01-01", [off("2027-02-03", "2027-02-08")]), "a Sunday inside does not count").toEqual({ least: 18500 - 4 * 712, off: 5 });
    expect(guaranteeFor(R, "2027-02", "2027-02-15", []).least, "half of the month").toBe(9250);
    expect(guaranteeFor(R, "2027-02", "2026-01-01", [], "2027-02-14").least).toBe(9250);
    expect(guaranteeFor(R, "2027-02", "2026-01-01", [off("2027-01-01", "2027-03-31")]).least).toBe(2124);
  });
  it("joins slots that are next to each other", () => {
    const h = weekFrom(R, ["1-0", "1-1", "3-0", "3-2"]);
    expect(h).toEqual({ week: "1:540-825,3:540-660,3:900-1020", workDays: "1,3", workFrom: 540, workTo: 1020 });
    const at = (s: string, durationMin: number) => worksAt(h, [], { scheduledAt: ist(s), durationMin });
    expect(at("2027-01-04T10:00", 180), "a doctor visit across two slots").toBe(true);
    expect(at("2027-01-04T15:00", 120)).toBe(false);
    expect(at("2027-01-06T10:00", 180), "the middle slot was not chosen").toBe(false);
    expect(at("2027-01-06T15:00", 120)).toBe(true);
    expect(at("2027-01-05T09:00", 60)).toBe(false);
    const all = startHours(R);
    expect(all.week.split(",")).toHaveLength(6);
    expect(fullDay(R, { workType: "FLEXIBLE", week: weekFrom(R, allPicks(R)).week })).toBe(true);
    expect(fullDay(R, { workType: "FLEXIBLE", week: null })).toBe(false);
  });
});
