// Government help for older people. General information only: nothing here says that a person qualifies.
// Checked against the linked government pages in December 2026. Rules change, so every card says who to ask.
export interface Scheme { key: string; name: string; from: number; what: string; who: string; take: string[]; ask: string; phone?: string; link: string; linkName: string; task: string }

export const CHECKED = "December 2026";
export const SCHEMES: Scheme[] = [
  {
    key: "elderline", name: "Elderline, 14567", from: 60, phone: "14567",
    what: "The national helpline for senior citizens. Free advice on pensions, legal questions, hospitals and old-age homes, someone to talk to, and help when an older person is being mistreated.",
    who: "Any senior citizen, or someone calling for one. Open 8 AM to 8 PM, every day.",
    take: [], ask: "It gives advice and arranges help. It does not pay money.",
    link: "https://www.pib.gov.in/PressReleasePage.aspx?PRID=1759358", linkName: "Government announcement", task: "Save Elderline 14567 in the phone",
  },
  {
    key: "ayushman", name: "Ayushman Vay Vandana card", from: 70,
    what: "Hospital cover of up to ₹5 lakh a year for people aged 70 and over, whatever their income.",
    who: "The age on the Aadhaar card counts. People with CGHS, ECHS or similar government cover have to choose one or the other.",
    take: ["Aadhaar card with the right date of birth", "The phone linked to Aadhaar"],
    ask: "The government says cards are made in every state, but hospitals differ. Ask your hospital's Ayushman desk if it takes the card, before you need it.",
    link: "https://beneficiary.nha.gov.in", linkName: "Official card website", task: "Ask the hospital about the Ayushman Vay Vandana card",
  },
  {
    key: "jeevan", name: "Jeevan Pramaan life certificate", from: 50,
    what: "The yearly proof for pensioners, done on a phone by face scan or at home with a postman, instead of a trip to the bank.",
    who: "People who draw a pension from an office that accepts it.",
    take: ["Aadhaar number", "Pension payment order (PPO) number", "Pension bank account details", "A phone"],
    ask: "Ask the bank or pension office if they accept the digital certificate. The post office may charge a small fee for a home visit.",
    link: "https://jeevanpramaan.gov.in", linkName: "Official Jeevan Pramaan website", task: "Do the yearly life certificate",
  },
  {
    key: "ignoaps", name: "National old age pension", from: 60,
    what: "A monthly pension for older people in households below the poverty line. States add their own amount, so it differs from place to place.",
    who: "People aged 60 or over from a below-poverty-line household. State rules can differ.",
    take: ["Proof of age", "Below-poverty-line card or number", "Bank passbook"],
    ask: "Ask at the gram panchayat, municipal office or social welfare office.",
    link: "https://www.myscheme.gov.in/schemes/nsap-ignoaps", linkName: "Details on myScheme", task: "Ask the local office about the old age pension",
  },
];

/** Splits the list by age alone. Everything else has to be asked, so this never says "you qualify". */
export const schemesFor = (age: number) => ({ now: SCHEMES.filter((s) => age >= s.from), later: SCHEMES.filter((s) => age < s.from) });
