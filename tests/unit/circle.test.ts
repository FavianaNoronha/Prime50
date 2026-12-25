import { describe, expect, it } from "vitest";
import { byDay } from "@/lib/circle-rules";
import { TOO_LATE, medStep } from "@/lib/med-ladder";
import { SCHEMES, schemesFor } from "@/lib/schemes";

const at = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3));

describe("missed medicines", () => {
  it("reminds the member first and tells the family an hour later", () => {
    expect(medStep(at("10:29"), "MORNING", [])).toBeNull();
    expect(medStep(at("10:30"), "MORNING", [])).toBe("MEMBER");
    expect(medStep(at("10:45"), "MORNING", ["MEMBER"])).toBeNull();
    expect(medStep(at("11:30"), "MORNING", ["MEMBER"])).toBe("FAMILY");
    expect(medStep(at("11:40"), "MORNING", ["MEMBER", "FAMILY"])).toBeNull();
    expect(medStep(at("14:59"), "AFTERNOON", [])).toBeNull();
    expect(medStep(at("22:00"), "EVENING", ["MEMBER"])).toBe("FAMILY");
  });
  it("sends no old news after the server was asleep", () => {
    expect(medStep(at("11:30") + TOO_LATE, "MORNING", [])).toBeNull();
    expect(medStep(at("23:00"), "AFTERNOON", [])).toBeNull();
  });
});

describe("government help", () => {
  it("shows the over-70 card only from 70, and says who to ask on every card", () => {
    expect(schemesFor(69).now.map((s) => s.key)).not.toContain("ayushman");
    expect(schemesFor(70).now.map((s) => s.key)).toContain("ayushman");
    expect(schemesFor(52).later.length).toBeGreaterThan(0);
    for (const s of SCHEMES) { expect(s.ask.length, s.key).toBeGreaterThan(20); expect(s.link, s.key).toMatch(/^https:\/\/[^/]*\.gov\.in/); }
  });
  it("never promises that someone qualifies", () => {
    expect(JSON.stringify(SCHEMES)).not.toMatch(/you (qualify|are eligible|will get)|guaranteed|entitled/i);
  });
});

it("the calendar is in date order, then by time", () => {
  const days = byDay([{ kind: "TASK", day: "2026-12-30", title: "b" }, { kind: "VISIT", day: "2026-12-30", time: "09:00", title: "a" }, { kind: "PAPER", day: "2026-12-28", title: "first" }]);
  expect(days.map(([d, l]) => [d, l.map((i) => i.title)])).toEqual([["2026-12-28", ["first"]], ["2026-12-30", ["a", "b"]]]);
});
