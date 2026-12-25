import "server-only";
import type { ParentProfile } from "@prisma/client";
import { parentsFor } from "../access";
import { MIN_AGE, regionOf } from "../catalog";
import { firstName, fmtDate, fmtDateTime, fromIst, istDate } from "../format";
import type { MedView } from "../meds";
import type { Card } from "./cards";
import { parseDate, parseTime } from "./when";
import { detectIntent, detectService, readSlots, type Slots } from "./intent";
import { runTool, searchVault, type ToolCtx } from "./tools";

export interface LocalState {
  expecting?: "booking" | "scam" | "eligibility";
  slots?: Slots;
}
export interface TurnResult {
  text: string;
  cards: Card[];
  calls: { name: string; args: unknown; result: unknown }[];
  state?: LocalState;
}

function whichParent(text: string, parents: ParentProfile[], selectedId: string) {
  const t = text.toLowerCase();
  const byName = parents.find((p) => t.includes(firstName(p.fullName).toLowerCase()));
  if (byName) return byName;
  const rel = /\b(mom|mum|mummy|mother|amma|maa|mai|aai)('?s)?\b/.test(t) ? "Mother" : /\b(dad|daddy|father|papa|appa|nanna|pai|baba)('?s)?\b/.test(t) ? "Father" : null;
  return parents.find((p) => p.relation === rel) ?? parents.find((p) => p.id === selectedId) ?? parents[0];
}

const PLACE_WORD: Record<string, string> = { DIAGNOSTICS_PHARMACY: "Home", CYBER_SCAM_SHIELD: "Home", HOME_ATTENDANT: "Home", HOME_NURSING_PHYSIO: "Home" };

/** The offline assistant: reads the request with rules, then uses the same tools a language model would. */
export async function localTurn(text: string, ctx: ToolCtx, state: LocalState): Promise<TurnResult> {
  const calls: TurnResult["calls"] = [];
  const cards: Card[] = [];
  const use = async (name: string, args: Record<string, unknown>) => {
    const r = await runTool(name, args, ctx);
    calls.push({ name, args, result: r.data });
    if (r.card) cards.push(r.card);
    return r;
  };
  const done = (t: string, next?: LocalState): TurnResult => ({ text: t, cards, calls, state: next });

  const parents = await parentsFor(ctx.user);
  const self = ctx.user.role === "PARENT";
  const parent = whichParent(text, parents, state.slots?.parentId ?? ctx.parentId);
  const name = firstName(parent.fullName);
  const isSelf = self || parent.relation === "Self";
  let intent = detectIntent(text);

  if (state.expecting === "scam" && intent !== "emergency") intent = "scam";
  if (state.expecting === "eligibility" && /\d/.test(text) && intent === "unknown") intent = "eligibility";
  if (state.expecting === "booking" && (intent === "unknown" || intent === "greeting" || (intent === "vault" && detectService(text)))) intent = "booking";

  switch (intent) {
    case "emergency": {
      await use("trigger_sos_alert", { parentId: parent.id, reason: text.slice(0, 200) });
      return done(`If this is life-threatening, call 112 now. Shall I alert our team and ${isSelf ? "your family" : "everyone on " + name + "'s emergency list"}?`);
    }

    case "scam": {
      const bare = /^(check|is|i|please|can you)?.{0,40}(scam|suspicious|fraud|fake)( call| message| sms)?[?.! ]*$/i.test(text) && text.length < 70;
      if (bare && state.expecting !== "scam") return done("Tell me what they said, or paste the message here. If you have their number, add that too.", { expecting: "scam" });
      const r = (await use("analyze_scam_risk", { messageOrPhone: text, parentId: parent.id })).data as { level: string; headline: string; advice: string };
      return done(`${r.headline}. ${r.advice}${r.level === "LOW" ? "" : " I have asked our team to call you."}`);
    }

    case "mark_taken": {
      const list = (await runTool("get_today_medicines", { parentId: parent.id }, ctx)).data as { meds: MedView[] };
      const t = text.toLowerCase();
      const slot = /evening|night|dinner/.test(t) ? "EVENING" : /afternoon|lunch/.test(t) ? "AFTERNOON" : /morning|breakfast/.test(t) ? "MORNING" : null;
      const named = list.meds.filter((m) => t.includes(m.name.toLowerCase().split(/[\s+]/)[0]));
      const target = (named.length ? named : list.meds).filter((m) => !m.taken && (!slot || m.slot === slot));
      // With several to choose from and no name or time of day, ask. A wrong tick could mean a missed dose.
      if (!target.length || (!slot && target.length > 1)) {
        await use("get_today_medicines", { parentId: parent.id });
        return done(target.length ? "Which one? You can tick it on the list." : "Everything I could match is already ticked. Here is today's list.");
      }
      for (const m of target) await use("mark_medicine_taken", { medicationId: m.id });
      cards.splice(0, cards.length - 1);
      return done(`Done. I have ticked ${target.map((m) => `${m.name} ${m.dosage}`).join(" and ")}.`);
    }

    case "medicines": {
      const { meds } = (await use("get_today_medicines", { parentId: parent.id })).data as { meds: MedView[] };
      if (!meds.length) return done(`There are no medicines on ${isSelf ? "your" : name + "'s"} list yet.`);
      const left = meds.filter((m) => !m.taken);
      const low = meds.filter((m) => m.daysLeft <= 7);
      return done([
        left.length ? `${isSelf ? "You have" : name + " has"} ${left.length} of ${meds.length} left to take today: ${left.map((m) => `${m.name} ${m.dosage} (${m.slot.toLowerCase()})`).join(", ")}.` : "All of today's medicines are taken.",
        low.length ? `${[...new Set(low.map((m) => m.name))].join(" and ")} will run out within a week. I can book a pharmacy run.` : "",
      ].filter(Boolean).join(" "));
    }

    case "eligibility": {
      const age = Number(text.match(/\b(\d{2,3})\b(?!\s*(mg|am|pm))/)?.[1]);
      if (!age) return done("How old are they? Just the number is fine.", { expecting: "eligibility" });
      if (age > 115) return done("Please check that age and tell me again.", { expecting: "eligibility" });
      await use("check_50_plus_eligibility", { age_or_dob: age });
      return done(age >= MIN_AGE ? `Yes, ${age} qualifies. Membership includes the digital card, accompanied doctor visits, the medicine tracker, Scam Shield and the local club.` : `Not yet. Membership opens at ${MIN_AGE}, which is ${MIN_AGE - age} years away.`);
    }

    case "companions": {
      const language = text.match(/konkani|tulu|kannada|telugu|hindi|marathi|urdu|english/i)?.[0];
      const date = parseDate(text) ?? undefined;
      const { count, city } = (await use("list_available_companions", { parentId: parent.id, language, date })).data as { count: number; city: string };
      return done(count ? `${count} verified ${count === 1 ? "companion is" : "companions are"} free near ${city}${language ? ` and ${count === 1 ? "speaks" : "speak"} ${language}` : ""}. Tell me the day, time and place and I will draft a booking.` : `No one matches that near ${city}. Try another day or language.`);
    }

    case "visits": {
      const { visits } = (await use("get_upcoming_visits", { parentId: parent.id })).data as { visits: { when: string; title: string; status: string }[] };
      return done(visits.length ? `${isSelf ? "Your" : name + "'s"} next visit is ${visits[0].when}: ${visits[0].title}. ${visits[0].status}.` : `${isSelf ? "You have" : name + " has"} no visits booked. Would you like me to book one?`);
    }

    case "vault": {
      await use("query_health_vault", { question: text, parentId: parent.id });
      const v = await searchVault(parent.id, text);
      const t = text.toLowerCase();
      if (/allerg/.test(t)) { cards.length = 0; return done(`Recorded allergies for ${parent.fullName}: ${parent.allergies ?? "none recorded"}.`); }
      if (/blood group/.test(t)) { cards.length = 0; return done(`${parent.fullName}'s blood group is ${parent.bloodGroup ?? "not recorded yet"}.`); }
      if (/insurance|policy/.test(t)) {
        cards.length = 0;
        const d = v.docs.find((x) => x.docType === "INSURANCE");
        return done(d ? `${d.title}${d.providerOrPolicyNo ? `, ${d.providerOrPolicyNo}` : ""}. ${d.notes ?? ""} You will find it in the health vault.` : "There is no insurance document in the vault yet.");
      }
      if (/\bbp\b|blood pressure|sugar/.test(t) && !/change|medic|tablet|dr\b|doctor/.test(t) && v.vitals[0]) {
        cards.length = 0;
        const x = v.vitals.find((r) => (/sugar/.test(t) ? r.bloodSugar : r.systolic)) ?? v.vitals[0];
        return done(`The latest reading for ${name} was on ${fmtDate(x.recordedAt)}: ${[x.systolic && `BP ${x.systolic}/${x.diastolic}`, x.bloodSugar && `sugar ${x.bloodSugar}`].filter(Boolean).join(", ")}.`);
      }
      if (!v.reports.length) return done(`There are no visit reports for ${name} yet, so I cannot answer that.`);
      const r = v.reports[0];
      if (!v.matched) return done(`I could not find that in ${name}'s reports. The most recent one is from ${r.date}, shown below.`);
      if (/chang|medic|tablet|dose|prescri/.test(t)) {
        const changed = r.medicines.filter((m) => m.change !== "CONTINUED");
        return done(changed.length
          ? `At ${r.place} on ${r.date}: ${changed.map((m) => `${m.name} is now ${m.dosage}${m.note ? ` (${m.note.charAt(0).toLowerCase()}${m.note.slice(1)})` : ""}`).join("; ")}.${r.followUp ? ` Next review: ${r.followUp}.` : ""}`
          : `No medicine changed at the visit on ${r.date}.`);
      }
      if (/follow.?up|next review|go back/.test(t)) return done(r.followUp ? `The next review is due on ${r.followUp}.` : "No follow-up date was given at the last visit.");
      return done(`From the visit on ${r.date}: ${r.summary}`);
    }

    case "booking": {
      const s: Slots = { ...readSlots(text, state.slots ?? {}, regionOf(parent.city)), parentId: parent.id };
      if (!s.serviceType) return done("Of course. What is it for: a doctor visit, home tests, an errand, or something else?", { expecting: "booking", slots: s });
      s.place ??= PLACE_WORD[s.serviceType];
      if (!s.date) return done(`Which day${s.time ? "" : " and time"} should we come?`, { expecting: "booking", slots: s });
      if (!s.time) {
        // Someone answering "10" to "what time?" means ten o'clock.
        const bare = text.match(/^\s*(\d{1,2})\s*$/)?.[1];
        const t = bare ? parseTime(`at ${bare}`) : null;
        if (t) s.time = t.time;
        else return done("What time should we be there?", { expecting: "booking", slots: s });
      }
      if (!s.place) {
        const asked = state.slots?.serviceType && state.slots.date && state.slots.time;
        if (asked && text.trim().length > 2) s.place = text.trim().slice(0, 120);
        else return done(`Where to?${parent.preferredHospital ? ` ${isSelf ? "Your" : name + "'s"} usual hospital is ${parent.preferredHospital}.` : ""}`, { expecting: "booking", slots: s });
      } else if (/^(yes|usual|same|that one|the usual)/i.test(text) && parent.preferredHospital) s.place = parent.preferredHospital;
      if (/^(yes|usual|same|that one|the usual)/i.test(s.place) && parent.preferredHospital) s.place = parent.preferredHospital;
      const at = fromIst(s.date, s.time);
      const r = await use("create_booking", { parentId: parent.id, serviceType: s.serviceType, scheduledAt: at.toISOString(), hospitalOrLocation: s.place, specialNotes: s.notes });
      if (r.error) return done(`${(r.data as { error: string }).error} Which day and time would suit?`, { expecting: "booking", slots: { ...s, date: s.date === istDate() ? undefined : s.date, time: undefined } });
      return done(`Here is the booking for ${isSelf ? "you" : name}: ${fmtDateTime(at)}, ${s.place}.${s.timeGuessed ? " I guessed the time, so please check it." : ""} Shall I confirm?`);
    }

    case "chai": {
      const mood = text.replace(/^\s*(good morning|hello|hi)[,.! ]*/i, "").slice(0, 200);
      const r = (await use("submit_chai_checkin", { parentId: parent.id, moodNote: /\b(tired|unwell|sick|pain|happy|good|fine|sad|lonely|slept|better)\b/i.test(mood) ? mood : undefined })).data as { repeated: boolean };
      return done(r.repeated ? "I had already told your family this morning. Enjoy your chai." : `Lovely. I have told ${isSelf ? "your family" : "the family"} that all is well. Enjoy your chai.`);
    }

    case "greeting":
      return done(`Hello ${firstName(ctx.user.name)}. I can book a doctor visit, read out today's medicines, look up a past visit or check a suspicious call. What would you like?`);

    default:
      return done("I did not quite get that. Try: \"Book someone to take Mom to the hospital tomorrow at 10\", \"What medicines are left today?\", or \"Check this message\".");
  }
}
