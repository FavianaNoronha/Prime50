import assert from "node:assert/strict";
import { test } from "vitest";
import { extractFollowUp, extractMeds, extractVitals, localDebrief, redFlags } from "../../src/lib/ai/extract";
import { detectIntent, detectNeeds, detectPlace, detectService, isNo, isYes, readSlots } from "../../src/lib/ai/intent";
import { analyzeScam } from "../../src/lib/ai/scam";
import { parseDate, parseTime } from "../../src/lib/ai/when";

const NOW = new Date("2026-12-25T18:45:00Z"); // 00:15 on Saturday 26 December in India

test("dates are read in India time", () => {
  assert.equal(parseDate("today", NOW), "2026-12-26");
  assert.equal(parseDate("tomorrow at 10", NOW), "2026-12-27");
  assert.equal(parseDate("day after tomorrow", NOW), "2026-12-28");
  assert.equal(parseDate("on monday", NOW), "2026-12-28");
  assert.equal(parseDate("saturday", NOW), "2027-01-02");
  assert.equal(parseDate("5th January", NOW), "2027-01-05");
  assert.equal(parseDate("12/02", NOW), "2027-02-12");
  assert.equal(parseDate("31/02", NOW), null);
  assert.equal(parseDate("kal subah", NOW), "2026-12-27");
  assert.equal(parseDate("I need help", NOW), null);
});

test("times", () => {
  assert.equal(parseTime("tomorrow at 10 AM")?.time, "10:00");
  assert.equal(parseTime("4:30pm")?.time, "16:30");
  assert.equal(parseTime("12 am")?.time, "00:00");
  assert.equal(parseTime("at 4")?.time, "16:00");
  assert.equal(parseTime("11 baje")?.time, "11:00");
  assert.deepEqual(parseTime("tomorrow morning"), { time: "10:00", guessed: true });
  assert.equal(parseTime("on 5 January"), null);
});

test("the example booking from the plan", () => {
  const s = readSlots("Book someone to take Mom to Manipal Hospital Goa tomorrow at 10 AM, she needs a wheelchair", {}, "goa", NOW);
  assert.equal(s.serviceType, "OPD_ESCORT");
  assert.equal(s.place, "Manipal Hospital Goa");
  assert.equal(s.date, "2026-12-27");
  assert.equal(s.time, "10:00");
  assert.equal(s.notes, "Needs a wheelchair");
});

test("intents", () => {
  const cases: [string, string][] = [
    ["Book someone to take Mom to Manipal Hospital Goa tomorrow at 10 AM, she needs a wheelchair", "booking"],
    ["What did Dr. Kamat change in Dad's BP medication last month?", "vault"],
    ["What are my medicines today?", "medicines"],
    ["I took my morning tablets", "mark_taken"],
    ["Is this call a scam?", "scam"],
    ["Your Aadhaar parcel is seized, join Skype video call", "scam"],
    ["Is my father eligible, he is 62", "eligibility"],
    ["Which companions are available tomorrow who speak Konkani", "companions"],
    ["When is my next visit?", "visits"],
    ["I have chest pain", "emergency"],
    ["Amma has fallen in the bathroom", "emergency"],
    ["help", "emergency"],
    ["I need help with a bank visit on Monday", "booking"],
    ["Show the heart attack report from last year", "vault"],
    ["What is the emergency contact?", "unknown"],
    ["hello", "greeting"],
  ];
  for (const [text, want] of cases) assert.equal(detectIntent(text), want, text);
});

test("services, places and needs", () => {
  assert.equal(detectService("need a blood test at home"), "DIAGNOSTICS_PHARMACY");
  assert.equal(detectService("help with jeevan pramaan"), "LIFE_ADMIN_ERRAND");
  assert.equal(detectPlace("take dad to KMC on friday"), "KMC Hospital Attavar");
  assert.equal(detectPlace("take her to Dr Shenoy Clinic tomorrow"), "Dr Shenoy Clinic");
  assert.equal(detectPlace("I want to go to the doctor tomorrow"), null);
  assert.equal(detectNeeds("seeing dr. kamat, fasting"), "Fasting. Seeing Dr. Kamat");
});

test("yes and no", () => {
  for (const t of ["yes", "Yes please", "ok", "haan", "Confirm.", "ಹೌದು"]) assert.ok(isYes(t), t);
  for (const t of ["yes but at 11", "book a different one", "yesterday"]) assert.ok(!isYes(t), t);
  for (const t of ["no", "cancel", "not now"]) assert.ok(isNo(t), t);
  assert.ok(!isNo("nothing hurts"));
});

test("scam triage", () => {
  assert.equal(analyzeScam("Your Aadhaar parcel is seized. Join Skype video call with CBI officer or you will be arrested").level, "HIGH");
  assert.equal(analyzeScam("Dear customer your KYC has expired, account will be blocked. Click http://sbi-kyc.example/update").level, "HIGH");
  assert.equal(analyzeScam("Share the OTP sent to your phone").level, "MEDIUM");
  assert.equal(analyzeScam("Hi aunty, lunch on Sunday at our place?").level, "LOW");
  assert.equal(analyzeScam("See https://www.incometax.gov.in for details").level, "LOW");
  assert.notEqual(analyzeScam("See https://incometax.gov.in.pay-now.example/refund").level, "LOW");
});

test("visit notes", () => {
  const notes = "Dr. Kamat checked BP, 148/92. Telmisartan increased from 40 mg to 80 mg, morning. Metformin 500 mg continue 1-0-1. New: Pantoprazole 40 mg before breakfast. Fasting sugar 142. No chest pain. She felt dizzy on Sunday. Come back in 4 weeks.";
  assert.deepEqual(extractVitals(notes), { systolic: 148, diastolic: 92, bloodSugar: 142 });
  const meds = extractMeds(notes);
  assert.deepEqual(meds.map((m) => [m.name, m.dosage, m.change, m.slots.join("+")]), [
    ["Telmisartan", "80 mg", "CHANGED", "MORNING"],
    ["Metformin", "500 mg", "CONTINUED", "MORNING+EVENING"],
    ["Pantoprazole", "40 mg", "NEW", "MORNING"],
  ]);
  assert.equal(extractFollowUp(notes, NOW), "2027-01-23");
  const flags = redFlags(notes, extractVitals(notes)).join(" ");
  assert.match(flags, /Dizziness/);
  assert.doesNotMatch(flags, /Chest pain/);
});

test("an unknown reading stays empty", () => {
  const d = localDebrief("Doctor was happy with everything today and said to keep walking.", { name: "Meera", place: "KMC" }, NOW);
  assert.deepEqual(d.vitals, {});
  assert.deepEqual(d.medications, []);
  assert.equal(d.next_follow_up_date, null);
});
