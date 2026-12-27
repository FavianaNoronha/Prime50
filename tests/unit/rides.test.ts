import { expect, it } from "vitest";
import { SERVICES } from "@/lib/catalog";
import { sameName } from "@/lib/names";
import { RIDES, RIDE_KEYS, SPEND_CAP_INR, VEHICLE_KEYS, needsRide, rideFor, rideLine, rideTask } from "@/lib/rides";

it("never offers a companion's two-wheeler or a companion driving", () => {
  expect([...VEHICLE_KEYS]).toEqual(["CAB", "AUTO"]);
  expect(RIDES.OWN_DRIVER.help).toContain("does not drive");
});
it("lets the family book and pay unless they choose otherwise", () => {
  expect(rideFor("OPD_ESCORT")).toEqual({ ride: "FAMILY", vehicle: "CAB" });
  expect(rideFor("OPD_ESCORT", "HELPER", "AUTO")).toEqual({ ride: "HELPER", vehicle: "AUTO" });
  expect(rideFor("OPD_ESCORT", "OWN_DRIVER", "CAB")).toEqual({ ride: "OWN_DRIVER", vehicle: null });
  for (const s of SERVICES.filter((x) => !needsRide(x.type))) expect(rideFor(s.type, "HELPER", "CAB")).toEqual({ ride: null, vehicle: null });
  for (const ride of RIDE_KEYS) { const r = rideFor("OPD_ESCORT", ride); expect(rideLine(r)).toBeTruthy(); expect(rideTask(r, "Meera")).toBeTruthy(); }
  expect(rideTask({ ride: "HELPER", vehicle: "CAB" }, "Meera")).toContain(SPEND_CAP_INR.toLocaleString("en-IN"));
});
it("does not promise that a fare is part of the price", () => {
  for (const t of ["OPD_ESCORT", "SOCIAL_MOBILITY"]) expect(SERVICES.find((s) => s.type === t)!.blurb).toContain("paid separately");
});
it("matches a hospital by its whole name only", () => {
  expect(sameName("Continental Hospitals", "continental hospital")).toBe(true);
  expect(sameName("KIMS", "KIMS Hospitals, Gachibowli")).toBe(false);
  expect(sameName("KIMS Hospitals, Kondapur", "KIMS Hospitals, Gachibowli")).toBe(false);
  expect(sameName("", "")).toBe(false);
});
