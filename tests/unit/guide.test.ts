import { describe, expect, it } from "vitest";
import { SERVICES } from "@/lib/catalog";
import { WELCOME, facts, localGuide, type GuideReply, type GuideState } from "@/lib/ai/guide";

const NOW = new Date("2026-12-25T18:45:00Z"); // 00:15 on Saturday 26 December in India
const ask = (t: string, s?: GuideState) => localGuide(t, s, "en-IN", NOW);
const chat = (...lines: string[]) => lines.reduce<GuideReply>((r, l) => ask(l, r.state), { text: "", state: {} });

describe("the guide for newcomers", () => {
  it.each([
    ["What is this website about?", /club for people who are 50/], ["what is prime50", /club for people/], ["explain this website to me", /club for people/], ["how does it work?", /club for people/],
    ["What does it cost?", /₹999/], ["How much is a doctor visit?", /₹999/], ["price of blood test at home", /₹499/], ["Tell me about the plans", /₹3,499/],
    ["Is it safe?", /police verification/], ["Is this website a scam?", /police verification/], ["who comes to the house?", /police verification/],
    ["Can I cancel?", /4 hours/], ["How can I pay?", /UPI/], ["Do you work in Mumbai?", /not in other cities/], ["I live in Dubai, will I get updates?", /pay in dollars/],
    ["What services do you have?", /8 services/], ["are you a real person?", /not a person/], ["I want a job", /Careers/], ["Should I take this tablet?", /cannot give medical advice/],
    ["hello", /welcome/], ["my mother is 62, is she eligible", /62 qualifies/], ["who can join?", /50 or older/], ["asdf qwer", /not sure/],
  ])("%s", (q, want) => { expect(ask(q).text).toMatch(want); expect(ask(q).visit).toBeUndefined(); });

  it("books any service through the conversation", () => {
    for (const s of SERVICES) {
      const lines = ["tomorrow at 10 AM", "Kadri Temple"];
      let r = chat("I want to book something", s.name);
      while (!r.visit && lines.length) r = ask(lines.shift()!, r.state);
      expect(r.visit, s.name).toMatchObject({ serviceType: s.type, date: "2026-12-27", time: "10:00" });
      expect(chat(`Book: ${s.name}`).state.slots?.serviceType).toBe(s.type);
    }
    expect(ask("Book someone to take my mother to KMC hospital tomorrow at 10 am, she needs a wheelchair").visit).toEqual({ serviceType: "OPD_ESCORT", date: "2026-12-27", time: "10:00", place: "KMC Hospital Attavar", notes: "Needs a wheelchair" });
  });
  it("answers a question in the middle, opens the form on yes and drops it on no", () => {
    const asked = chat("Book a doctor visit", "What does it cost?");
    expect(asked.text).toMatch(/₹999.*carry on/); expect(asked.state.expecting).toBe("booking");
    const ready = chat("Book a doctor visit", "tomorrow at 10 am", "Manipal Hospital Goa");
    expect(ready.visit?.place).toBe("Manipal Hospital Goa");
    expect(ask("make it 11 am", ready.state).visit).toMatchObject({ time: "11:00", place: "Manipal Hospital Goa" });
    expect(ask("yes", ready.state).open).toBe(true);
    expect(ask("no", ready.state).state).toEqual({});
    expect(ask("yes").open).toBeUndefined();
  });
  it("will not prepare a visit in the past or far ahead", () => {
    expect(chat("Book a doctor visit", "today at 12:20 am", "KMC").visit).toBeUndefined();
    expect(ask("Book a doctor visit to KMC on 5 December at 10 am")).toMatchObject({ text: expect.stringMatching(/six months/) });
  });
  it("sends emergencies to 112 and never claims to have alerted anyone", () => {
    const r = ask("my father has chest pain");
    expect(r.text).toMatch(/112/); expect(r.text).toMatch(/cannot send help/); expect(r.links?.[0].href).toBe("tel:112");
  });
  it("checks a suspicious message", () => expect(chat("Is this call a scam?", "This is CBI, you are under digital arrest, share your OTP and pay now").text).toMatch(/1930/));
  it("introduces itself in the visitor's language", () => {
    expect(ask("यह क्या है")).toMatchObject({ text: WELCOME["hi-IN"], lang: "hi-IN" });
    expect(ask("ಇದು ಏನು").lang).toBe("kn-IN"); expect(ask("ఇది ఏమిటి").lang).toBe("te-IN");
    expect(localGuide("हे काय आहे", {}, "mr-IN").lang).toBe("mr-IN");
    for (const t of Object.values(WELCOME)) expect(t).toContain("999");
  });
  it("keeps private things and banned words out", () => {
    expect([facts(), ...Object.values(WELCOME)].join()).not.toMatch(/elderly|old age|demo\.prime50|payout/i);
  });
});
