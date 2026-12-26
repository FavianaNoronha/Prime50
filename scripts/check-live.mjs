// Runs before the live site starts. It stops the start if a setting would put real families at risk, and lists what is not connected yet.
const e = process.env, stop = [], note = [];
const need = (ok, why) => { if (!ok) stop.push(why); };
need(e.NEXT_PUBLIC_DEMO_MODE !== "true", 'NEXT_PUBLIC_DEMO_MODE is "true". Anyone could sign in as anyone. Set it to "false" and build again.');
need((e.JWT_SECRET ?? "").length >= 32, "JWT_SECRET is missing or shorter than 32 letters.");
need((e.FILE_KEY ?? "").length >= 32, "FILE_KEY is missing or shorter than 32 letters. It encrypts stored documents.");
need(e.FILE_KEY !== e.JWT_SECRET, "FILE_KEY and JWT_SECRET must be different.");
need(/^https:\/\/[^/]+$/.test(e.APP_URL ?? ""), "APP_URL must be the site's own https address, with nothing after the name.");
need(/^postgres(ql)?:/.test(e.DATABASE_URL ?? ""), "DATABASE_URL must be a PostgreSQL address.");
need(!/supabase\.com/.test(e.DATABASE_URL ?? "") || /sslmode=(require|verify)/.test(e.DATABASE_URL), "DATABASE_URL must end with ?sslmode=require, so that nothing travels unencrypted.");
const files = e.SUPABASE_URL && e.SUPABASE_SECRET_KEY;
need(e.STORAGE_DIR || files, "Set SUPABASE_URL and SUPABASE_SECRET_KEY, or point STORAGE_DIR at a permanent disk. Otherwise uploaded documents are lost at the next update.");
need(!/^sb_publishable_/.test(e.SUPABASE_SECRET_KEY ?? ""), "SUPABASE_SECRET_KEY holds the publishable key. Use the secret one.");
if (e.TIMERS === "off") need(e.CRON_SECRET, "TIMERS is off, so CRON_SECRET is needed for the scheduler.");

const both = (...k) => k.every((x) => e[x]);
if (!both("WHATSAPP_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "OPS_WHATSAPP")) note.push("WhatsApp: SOS and other alerts only show on the desk's screen. Someone must be watching it.");
if (!both("RESEND_API_KEY", "EMAIL_FROM")) note.push("Email: people who forget their password must write to you.");
if (!both("RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET")) note.push("Razorpay: nobody can pay online in rupees.");
if (e.STRIPE_SECRET_KEY && !e.STRIPE_WEBHOOK_SECRET) note.push("Stripe: STRIPE_WEBHOOK_SECRET is missing, so a payment is missed if someone closes the page too early.");
if (!e.STRIPE_SECRET_KEY) note.push("Stripe: families abroad cannot pay online.");
if (!e.NEXT_PUBLIC_CONTACT_EMAIL) note.push("Contact email: the Contact page says it is being set up.");
if (!e.ANTHROPIC_API_KEY && !e.OPENAI_API_KEY) note.push("AI: the simple built-in helper is used, and photos of papers are not read.");
if (note.length) console.log(`Not connected yet:\n- ${note.join("\n- ")}`);
if (stop.length) { console.error(`The live site cannot start:\n- ${stop.join("\n- ")}`); process.exit(1); }
