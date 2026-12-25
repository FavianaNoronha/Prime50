# Prime50

Care coordination for Indian families. A son or daughter anywhere can arrange a verified companion for a parent aged 50 or over, and the parent gets a simple large-button screen of their own. Built for Goa, Mangalore/Udupi and Hyderabad.

> Everyone in the demo data is invented. The company and hospital names are samples, not partners.

## Run it

You need Node.js 20.9 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. The first run creates `.env`, a local database and the demo families.

Use the **Demo: view as** list at the top of the page to become any of these people. Their password is `demo1234`, and every email ends in `@demo.prime50.in`.

| Login | Who they are | Opens |
| --- | --- | --- |
| `rohan` | Son in Bengaluru, mother in Mangalore | `/dashboard` |
| `clara` | Daughter in London, parents in Goa, pays in USD | `/dashboard` |
| `ananya` | Daughter in the same city as her father | `/dashboard` |
| `suresh` | Pays for himself | `/dashboard` |
| `meera` | Member, 50+ Easy Mode | `/parent` |
| `sharmila`, `savio` | Care companions | `/companion` |
| `admin` | Ops desk | `/admin` |
| `hospital` | Hospital discharge desk | `/admin/hospital-intake` |
| `hr` | Company HR | `/admin/corporate` |

## What is in it

- **50+ Easy Mode**: warm paper, brass buttons, large type, one column. Soft button clicks can be switched off.
- **Morning Chai & Radio**: a read-aloud bulletin and one button that tells the family all is well. If someone who usually checks in has not by 11:00 AM, ops is asked to call.
- **Yaadein**: weekly voice postcards in six languages, with family replies.
- **Sunday Fridge Gazette**: the week on one printed A4 sheet.
- **Voice Wellness**: off until the member switches it on. It compares pace and pauses with that person's own last 90 days. It is not a medical test.
- **Reviews**: only after a finished visit. Low ratings go to ops for a call. "Do not match again" is never shown to the companion.
- **Weak signal**: medicine ticks and chai check-ins made offline are kept on the phone and sent the same day. Health pages are never stored for offline use.

## What is simulated

| Part | Today | To make it real |
| --- | --- | --- |
| WhatsApp and SMS | Saved and shown in the app, never sent | Add a provider in `src/lib/notifications.ts` |
| Emergency SOS | Recorded for the ops desk, **no one is called** | Same as above, plus a staffed phone line |
| Payments | Sandbox, no money moves | Add Razorpay or Stripe keys to `.env`, then test in their test mode |
| AI helper | Built-in offline assistant | Add `ANTHROPIC_API_KEY`, or `OPENAI_API_KEY` and `OPENAI_MODEL` |
| English version of postcards told in other languages | Needs an AI key. Without one, the person can type a line in English | Same key as the AI helper |
| Aadhaar and police checks | Ops staff tick them by hand | Connect a verification service |

The live payment and AI connections are written but have not been tried with real keys.

## Rules the code enforces

- The AI helper only drafts a booking or an alert. Nothing happens until the person confirms.
- A visit report changes medicines only after the companion checks the draft against the prescription.
- One family cannot open another family's records or files.
- A companion cannot be assigned before all three checks are done and ops approves them.
- Aadhaar numbers are never stored.

## Assumptions to check

- Visits per plan: Essential 3 a month, Complete 8 a month, Recovery 12 in 30 days.
- What each companion earns per visit (`src/lib/catalog.ts`).
- Browser voice input does not support Konkani or Tulu, so those speakers type or use another language. Some browsers send speech to their own online service.

## Before real families use it

1. Set `NEXT_PUBLIC_DEMO_MODE="false"`. While it is on, anyone can sign in as a demo person.
2. Move to PostgreSQL: set `provider = "postgresql"` in `prisma/schema.prisma` and a new `DATABASE_URL`.
3. Set a long random `JWT_SECRET` and the real `APP_URL`.
4. Keep uploads in private cloud storage. `src/lib/storage.ts` writes to the local disk, which many hosts wipe.
5. Take a paid Open-Meteo plan, or set `WEATHER="off"`. Its free service is for non-commercial use.
6. Get legal advice on health data and consent under India's DPDP Act, and medical advice on the Voice Wellness wording.

GitHub stores this code but does not run it. It needs a host that runs Node.js and a database.

## Checks

```bash
npm run typecheck
npm test
npm run test:e2e
```

`npm test` runs the rule tests and the API tests. `npm run test:e2e` runs the browser journeys in the Google Chrome on your computer. Both build the app into a separate folder and use their own databases, so your demo data is not touched. `npm run test:unit` runs the rule tests alone, in under a second.

`npm run db:reset` wipes the local database and puts the demo families back.

## Where things are

- `src/app`: pages and API routes
- `src/lib`: business rules, access checks, payments
- `src/lib/ai`: the helper, its tools, scam checks and visit reports
- `src/components`: screens and shared parts
- `prisma`: database schema and demo data
