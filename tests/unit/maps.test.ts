import { afterEach, describe, expect, it, vi } from "vitest";
import type { CompanionTier } from "@prisma/client";
import { rankCompanions } from "@/lib/match";
import { HOSPITALS } from "@/lib/hospital-list";
import { estimate, trips } from "@/lib/travel";
import { AREA_AT, PODS, inPod, km, placeProblem, roughly, wayLink } from "@/lib/zones";

const home = { lat: 17.4462, lng: 78.3478 }, far = { lat: 17.4177, lng: 78.3391 };
const hyd = PODS[0];
describe("the first area", () => {
  it("is a 3 km circle around four places, and a new home there needs a pin", () => {
    expect(inPod(hyd, home)).toBe(true);
    expect(inPod(hyd, { lat: 17.4436, lng: 78.352 - 0.0277 })).toBe(true); // about 2.94 km west
    expect(inPod(hyd, { lat: 17.4436, lng: 78.352 - 0.0288 })).toBe(false); // about 3.05 km west
    expect(placeProblem("HYD_GACHIBOWLI", null)?.kind).toBe("missing");
    expect(placeProblem("HYD_GACHIBOWLI", home)).toBeNull();
    expect(placeProblem("HYD_GACHIBOWLI", far)?.kind).toBe("outside");
    expect(placeProblem("HYD_KONDAPUR", AREA_AT.HYD_KONDAPUR)).toBeNull();
    expect(placeProblem("HYD_KONDAPUR", { lat: 12.87, lng: 74.84 })?.kind).toBe("far");
    for (const c of ["MNG_CENTRAL", "NORTH_GOA_MAPUSA", "UDUPI", "HYD_SECUNDERABAD"] as const) expect(placeProblem(c, AREA_AT[c])?.kind, c).toBe("later");
    expect(placeProblem("MNG_CENTRAL", AREA_AT.MNG_CENTRAL, false), "a member we already have can still set a pin").toBeNull();
  });
  it("measures distance, hides exact starting places, and links to directions", () => {
    expect(km({ lat: 0, lng: 0 }, { lat: 1, lng: 0 })).toBeCloseTo(111.19, 1);
    expect(roughly({ lat: 17.446249, lng: 78.347851 })).toEqual({ lat: 17.446, lng: 78.348 });
    expect(wayLink(home)).toBe("https://www.google.com/maps/dir/?api=1&destination=17.4462,78.3478&travelmode=driving");
  });
  it("lists hospitals with their own web page, and none as checked", () => {
    for (const h of HOSPITALS) { expect(h.sourceUrl).toMatch(/^https:/); expect(h).not.toHaveProperty("erPhone"); expect(h).not.toHaveProperty("confirmedAt"); if (h.lat && h.lng) expect(km({ lat: h.lat, lng: h.lng }, AREA_AT[h.city]), h.name).toBeLessThan(5); }
  });
});

it("asks the favourite, then the backup, then someone they know, then whoever is quickest to arrive", () => {
  const c = (id: string, languages = "Telugu", rating = 4) => ({ id, city: "HYD_GACHIBOWLI" as const, languages, rating, tier: "CARE_COMPANION" as CompanionTier, penaltyFlags: 0 });
  const all = [c("slow"), c("quick"), c("quickHindi", "Hindi", 5), c("knows"), c("backup"), c("fav"), c("unknown")];
  const min = new Map([["slow", 40], ["quick", 14], ["quickHindi", 11], ["knows", 90], ["backup", 90], ["fav", 90]]);
  const ids = rankCompanions({ city: "HYD_GACHIBOWLI", languages: "Telugu" }, all, [{ companionId: "backup", preference: "BACKUP" }, { companionId: "fav", preference: "FAVORITE" }], "OPD_ESCORT", new Map([["knows", 2]]), min).map((x) => x.c.id);
  expect(ids).toEqual(["fav", "backup", "knows", "quick", "quickHindi", "slow", "unknown"]);
});

describe("travel times", () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });
  const answer = (rows: unknown, ok = true) => vi.fn(async () => new Response(JSON.stringify(rows), { status: ok ? 200 : 403 }));
  it("is an estimate that says so without a key, and asks nobody", async () => {
    vi.stubEnv("GOOGLE_MAPS_SERVER_KEY", ""); const f = answer([]); vi.stubGlobal("fetch", f);
    expect(await trips([home], [far])).toEqual([[estimate(home, far)]]);
    expect(estimate(home, far)).toMatchObject({ live: false }); expect(f).not.toHaveBeenCalled();
  });
  it("uses Google's minutes in traffic, whatever order they come in, and keeps them for a while", async () => {
    vi.stubEnv("GOOGLE_MAPS_SERVER_KEY", "k");
    const f = answer([{ originIndex: 0, destinationIndex: 1, duration: "1260s", condition: "ROUTE_EXISTS" }, { duration: "300s", condition: "ROUTE_EXISTS" }]); vi.stubGlobal("fetch", f);
    const to = [far, { lat: 17.43, lng: 78.37 }];
    expect(await trips([home], to)).toEqual([[{ min: 5, live: true }, { min: 21, live: true }]]);
    await trips([home], to); expect(f).toHaveBeenCalledTimes(1);
    const [url, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).not.toContain("k="); expect(JSON.parse(String(init.body))).toMatchObject({ travelMode: "DRIVE", routingPreference: "TRAFFIC_AWARE" });
  });
  it("falls back when Google refuses, and stops at the daily limit except for an SOS", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubEnv("GOOGLE_MAPS_SERVER_KEY", "k"); vi.stubGlobal("fetch", answer({}, false));
    const a = { lat: 17.5, lng: 78.4 }; expect((await trips([a], [home]))[0][0].live).toBe(false);
    vi.stubEnv("MAPS_ROUTES_PER_DAY", "1"); const f = answer([{ duration: "60s", condition: "ROUTE_EXISTS" }]); vi.stubGlobal("fetch", f);
    expect((await trips([a], [home]))[0][0].live).toBe(false); expect(f).not.toHaveBeenCalled();
    expect((await trips([a], [home], { urgent: true }))[0][0]).toEqual({ min: 1, live: true });
  });
});
