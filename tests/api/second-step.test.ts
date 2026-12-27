// Admin accounts need a password and a code from the phone.
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { hashPassword } from "../../src/lib/password";
import { makeResetToken } from "../../src/lib/reset-token";
import { codeFor, stepAt } from "../../src/lib/totp";
import { agent, db, type Go } from "./http";

let email = "", n = 0; // a new address each time, because sign-in tries are limited per address
const password = "a-long-password";
const row = () => db.user.findUniqueOrThrow({ where: { email } });
const signIn = async () => { const go = agent(); return { go, home: (await go.ok("/api/auth/login", "POST", { email, password })).home as string }; };
const send = (go: Go, code: string) => go("/api/auth/code", "POST", { code });
/** Codes work once, so tests that sign in twice pretend the last one was long ago. */
const forget = () => db.user.update({ where: { email }, data: { codeStep: 0 } });
const setUp = async () => {
  const { go } = await signIn();
  const secret = /data-key="([A-Z2-7]{32})"/.exec(await go.ok("/login/code"))![1];
  const r = await go.ok("/api/auth/code", "POST", { code: codeFor(secret, stepAt(Date.now())) });
  return { go, secret, backup: r.backup as string[] };
};
beforeEach(async () => {
  email = `desk.head${++n}@example.com`;
  await db.user.create({ data: { email, name: "Desk Head", role: "ADMIN", passwordHash: hashPassword(password) } });
});
afterAll(async () => { await db.user.deleteMany({ where: { email: { startsWith: "desk.head" } } }); await db.$disconnect(); });

describe("the second sign-in step", () => {
  it("a password alone opens nothing but the code page", async () => {
    const { go, home } = await signIn();
    expect(home).toBe("/login/code");
    for (const p of ["/admin", "/admin/alerts", "/account"]) expect((await go(p)).location, p).toMatch(/\/login\/code$/);
    for (const [p, m] of [["/api/admin/companions", "GET"], ["/api/bookings", "GET"], ["/api/sos/x", "PATCH"], ["/api/auth/code", "DELETE"]]) expect((await go(p, m, m === "DELETE" ? { code: "123456" } : undefined)).status, p).toBe(401);
    expect((await send(agent(), "123456")).status, "a code without a password").toBe(401);
  });

  it("opens after the right code, and never shows the secret or backup codes again", async () => {
    const { go, secret, backup } = await setUp();
    expect(backup).toHaveLength(10);
    await go.ok("/admin");
    const u = await row();
    expect(JSON.stringify(u)).not.toContain(secret);
    expect(u.backupCodes).not.toContain(backup[0]);
    const { go: again } = await signIn();
    expect(await again.ok("/login/code")).not.toContain("data-key");
  });

  it("a code works once, even when sent twice at the same moment", async () => {
    const { secret } = await setUp();
    const used = codeFor(secret, (await row()).codeStep);
    expect((await send((await signIn()).go, used)).status, "the one used for setup").toBe(400);
    await forget();
    const [a, b] = [await signIn(), await signIn()], code = codeFor(secret, stepAt(Date.now()));
    expect((await Promise.all([send(a.go, code), send(b.go, code)])).map((r) => r.status).sort()).toEqual([200, 400]);
  });

  it("stops guessing after five wrong codes, even all at once, and lets the owner in later", async () => {
    const { secret } = await setUp();
    await forget();
    const { go } = await signIn(), right = codeFor(secret, stepAt(Date.now()));
    const wrong = right === "000000" ? "000001" : "000000";
    const all = (await Promise.all(Array.from({ length: 9 }, () => send(go, wrong)))).map((r) => r.status);
    expect(all.filter((s) => s === 400).length).toBeLessThanOrEqual(5);
    expect(all).toContain(429);
    expect((await send(go, codeFor(secret, stepAt(Date.now())))).status, "the right code is refused too").toBe(429);
    await db.user.update({ where: { email }, data: { codeLockedUntil: new Date(Date.now() - 1000) } });
    expect((await send(go, codeFor(secret, stepAt(Date.now())))).status).toBe(200);
  });

  it("a backup code signs in once, typed any way", async () => {
    const { backup } = await setUp();
    const { go } = await signIn();
    expect((await send(go, backup[3].toLowerCase().replace("-", " "))).status).toBe(200);
    await go.ok("/admin");
    expect((await send((await signIn()).go, backup[3])).status).toBe(400);
    expect(await go.ok("/account")).toMatch(/9(<!-- -->)? backup/);
  });

  it("a new password by email does not get round the code", async () => {
    await setUp();
    process.env.JWT_SECRET = "test-only-secret-test-only-secret-1234";
    const go = agent();
    const r = await go.ok("/api/auth/reset", "POST", { token: await makeResetToken(await row()), password: "another-long-password" });
    expect(r.home).toBe("/login/code");
    expect((await go("/admin")).location).toMatch(/\/login\/code$/);
  });

  it("changing phone needs a code, and signs out every device", async () => {
    const { go, backup } = await setUp();
    const { go: other } = await signIn();
    await other.ok("/api/auth/code", "POST", { code: backup[0] });
    expect((await go("/api/auth/code", "DELETE", { code: "ZZZZZ-ZZZZZ" })).status).toBe(400);
    await go.ok("/api/auth/code", "DELETE", { code: backup[1] });
    expect((await other("/admin")).status).toBe(307);
    expect((await other("/api/admin/companions")).status).toBe(401);
    expect(await (await signIn()).go.ok("/login/code")).toContain("data-key");
  });

  it("families are not asked for a code", async () => {
    await db.user.update({ where: { email }, data: { role: "PAYER" } });
    expect((await signIn()).home).toBe("/dashboard");
  });
});
