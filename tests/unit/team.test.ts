// The team's test version: closed until the shared password is typed.
import { afterEach, expect, it } from "vitest";
import { inside, isTeam, openToAll, rightPassword, teamPass } from "../../src/lib/team";

afterEach(() => { delete process.env.TEAM_PASSWORD; });
it("is off unless a password is set", () => {
  expect([isTeam(), rightPassword("")]).toEqual([true, false]);
});
it("needs the right password, and a new one shuts out the old", () => {
  process.env.JWT_SECRET = "x".repeat(40); process.env.TEAM_PASSWORD = "mango-river-lamp";
  const old = teamPass();
  expect([isTeam(), isTeam("mango-river-lamp"), isTeam(old), rightPassword(" mango-river-lamp "), rightPassword("mango")]).toEqual([false, false, true, true, false]);
  process.env.TEAM_PASSWORD = "another-password";
  expect(isTeam(old)).toBe(false);
});
it("leaves only harmless addresses open", () => {
  for (const p of ["/team", "/api/health", "/_next/static/a.js", "/sw.js"]) expect(openToAll(p), p).toBe(true);
  for (const p of ["/", "/admin", "/api/auth/demo-switch", "/teams", "/team/x", "/api/health/x", "/_next/image", "/api/files/a.pdf", "/x/sw.js"]) expect(openToAll(p), p).toBe(false);
});
it("never sends anyone to another site", () => {
  expect(["/admin?a=1", "//evil.example", "/\\evil.example", "https://evil.example", "", null].map(inside)).toEqual(["/admin?a=1", "/", "/", "/", "/", "/"]);
});
