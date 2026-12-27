import { describe, expect, it } from "vitest";
import { onlineUrl, pasted } from "../../scripts/online-url.mjs";

const pooler = "postgresql://postgres.abc:[YOUR-PASSWORD]@aws-0-ap-south-1.pooler.supabase.com:5432/postgres";
describe("online database address", () => {
  it("fills in the password, whatever signs it has, and asks for encryption", () => {
    const u = new URL(onlineUrl(pooler, "p@ss/$&#1"));
    expect(decodeURIComponent(u.password)).toBe("p@ss/$&#1");
    expect(u.hostname).toBe("aws-0-ap-south-1.pooler.supabase.com");
    expect(u.searchParams.get("sslmode")).toBe("require");
    expect(u.searchParams.get("connection_limit")).toBe("5");
  });
  it("takes a value copied with its name or its quote marks", () => {
    for (const v of ["a'b", "'a'b'", "\"a'b\"", "PASS='a'b'", " a'b "]) expect(pasted("PASS", v), v).toBe("a'b");
    expect([pasted("PASS"), pasted("PASS", "'"), pasted("PASS", "x=y")]).toEqual(["", "'", "x=y"]);
  });
  it("cannot be talked out of encryption", () => expect(onlineUrl(`${pooler}?sslmode=disable`, "x")).toContain("sslmode=require"));
  it.each([
    ["", "x", /Paste the database address/],
    [pooler, "", /password/],
    ["https://abc.supabase.co", "", /postgresql:\/\//],
    [pooler.replace("5432", "6543"), "x", /Session pooler/],
    ["postgresql://postgres:[YOUR-PASSWORD]@db.abc.supabase.co:5432/postgres", "x", /Session pooler/],
  ])("explains what is wrong with %s", (a, p, why) => expect(() => onlineUrl(a, p)).toThrow(why));
});
