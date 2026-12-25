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

## What is simulated

| Part | Today | To make it real |
| --- | --- | --- |
| WhatsApp and SMS | Saved and shown in the app, never sent | Add a provider in `src/lib/notifications.ts` |
| Emergency SOS | Recorded for the ops desk, **no one is called** | Same as above, plus a staffed phone line |
| Payments | Sandbox, no money moves | Add Razorpay or Stripe keys to `.env`, then test in their test mode |
| AI helper | Built-in offline assistant | Add `ANTHROPIC_API_KEY`, or `OPENAI_API_KEY` and `OPENAI_MODEL` |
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
5. Get legal advice on health data and consent under India's DPDP Act.

GitHub stores this code but does not run it. It needs a host that runs Node.js and a database.

## Checks

```bash
npm run typecheck
npm test
npm run build
npm run start:test
```

With `start:test` running, open a second terminal and run `npm run test:e2e`. It uses its own database, so the demo data is not touched.

`npm run db:reset` wipes the local database and puts the demo families back.

## Where things are

- `src/app`: pages and API routes
- `src/lib`: business rules, access checks, payments
- `src/lib/ai`: the helper, its tools, scam checks and visit reports
- `src/components`: screens and shared parts
- `prisma`: database schema and demo data
