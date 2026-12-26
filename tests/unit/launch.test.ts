// Rules added before launch: unanswered SOS, Stripe's signature, and papers kept in an online store.
import { createHmac } from "node:crypto";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { signedByStripe } from "../../src/lib/payments";
import { SOS_NUDGES, familyHears, sosNudge } from "../../src/lib/sos-rules";
import { readUpload, removeUpload, saveUpload } from "../../src/lib/storage";

describe("an unanswered SOS", () => {
  const pressed = new Date("2026-12-26T10:00:00Z"), after = (m: number) => new Date(pressed.getTime() + m * 60_000);
  it("is raised again after 2 minutes, and each step goes once", () => {
    expect(sosNudge(pressed, 0, after(1.9))).toBeNull();
    expect(sosNudge(pressed, 0, after(2))).toBe(1);
    expect(sosNudge(pressed, 1, after(3))).toBeNull();
    expect(sosNudge(pressed, 1, after(4))).toBe(2);
  });
  it("sends one message after an outage, not every one that was missed", () => {
    expect(sosNudge(pressed, 0, after(25))).toBe(6);
    expect(sosNudge(pressed, SOS_NUDGES.length, after(500))).toBeNull();
  });
  it("tells the family at 2 and 10 minutes, even when steps were missed", () => {
    expect([familyHears(0, 1), familyHears(1, 2), familyHears(3, 4), familyHears(0, 9)]).toEqual([true, false, true, true]);
  });
});

it("Stripe's message needs the right secret, the exact words and a fresh time", () => {
  const now = Date.now(), t = Math.floor(now / 1000), raw = '{"a":1}';
  const sign = (at: number, body = raw, secret = "s") => `t=${at},v1=${createHmac("sha256", secret).update(`${at}.${body}`).digest("hex")}`;
  expect(signedByStripe(raw, sign(t), "s", now)).toBe(true);
  expect(signedByStripe(raw, `t=${t},v1=00,${sign(t).split(",")[1]}`, "s", now), "two signatures while a secret is being changed").toBe(true);
  for (const bad of [sign(t, raw, "other"), sign(t, '{"a":2}'), sign(t - 400), "", null, "t=,v1=", `t=${t}`]) expect(signedByStripe(raw, bad, "s", now)).toBe(false);
});

describe("papers in the online store", () => {
  const kept = new Map<string, Buffer>(), keys: unknown[] = [];
  let server: Server, down = false;
  beforeAll(async () => {
    server = createServer((req, res) => {
      const parts: Buffer[] = [];
      req.on("data", (c: Buffer) => parts.push(c)).on("end", () => {
        keys.push([req.headers.apikey, req.headers.authorization]);
        const url = req.url!, say = (code: number, body: string | Buffer = "{}") => { res.statusCode = code; res.end(body); };
        if (down) return say(500);
        if (req.method === "POST") { kept.set(url, Buffer.concat(parts)); return say(200); }
        const file = kept.get(url);
        if (!file) return say(400, '{"error":"not_found"}');
        if (req.method === "DELETE") { kept.delete(url); return say(200); }
        say(200, file);
      });
    });
    await new Promise<void>((ok) => server.listen(0, ok));
    Object.assign(process.env, { SUPABASE_URL: `http://localhost:${(server.address() as AddressInfo).port}/`, SUPABASE_SECRET_KEY: "sb_secret_test", FILE_KEY: "unit-file-key" });
  });
  afterAll(() => { server.close(); delete process.env.SUPABASE_URL; delete process.env.SUPABASE_SECRET_KEY; });

  it("leave this server encrypted, open again, and are gone after deleting", async () => {
    const text = "%PDF-1.4 blood group B+", url = await saveUpload(new File([text], "x.pdf"));
    const [[at, stored]] = [...kept];
    expect(at).toMatch(/^\/storage\/v1\/object\/prime50-files\/[0-9a-f-]{36}\.pdf$/);
    expect(stored.toString("latin1")).not.toContain("blood group");
    expect(keys[0], "the new kind of key goes in apikey alone").toEqual(["sb_secret_test", undefined]);
    expect((await readUpload(url)).data.toString()).toBe(text);
    await removeUpload(url);
    expect(kept.size).toBe(0);
    await expect(readUpload(url)).rejects.toMatchObject({ status: 404 });
    await removeUpload(url); // already gone is fine
  });
  it("say so when the store is down, instead of losing a paper quietly", async () => {
    down = true;
    await expect(saveUpload(new File(["%PDF-1.4"], "x.pdf"))).rejects.toMatchObject({ status: 502 });
    await expect(removeUpload("/api/files/a.pdf")).rejects.toMatchObject({ status: 502 });
    down = false;
  });
});
