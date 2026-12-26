import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "./api";

// Health documents stay outside /public and are only served by /api/files after an access check.
// They are kept on the local disk, or in a private Supabase Storage bucket when SUPABASE_SECRET_KEY is set. Supabase only ever holds the encrypted bytes.
const DIR = process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav",
};
const online = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_SECRET_KEY);
async function bucket(method: string, name: string, body?: Buffer) {
  const k = process.env.SUPABASE_SECRET_KEY!, at = `${process.env.SUPABASE_URL!.replace(/\/$/, "")}/storage/v1/object/${process.env.SUPABASE_BUCKET || "prime50-files"}/${name}`;
  try {
    return await fetch(at, {
      method, body: body && new Uint8Array(body), signal: AbortSignal.timeout(20_000), cache: "no-store",
      // Older keys are JWTs and are also expected here. The new sb_secret_ keys go in apikey alone.
      headers: { apikey: k, ...(k.startsWith("eyJ") && { Authorization: `Bearer ${k}` }), ...(body && { "Content-Type": "application/octet-stream" }) },
    });
  } catch { throw new HttpError(502, "Our file store did not answer. Please try again."); }
}
async function put(name: string, data: Buffer) {
  if (!online()) { await mkdir(DIR, { recursive: true }); return writeFile(path.join(DIR, name), data, { mode: 0o600 }); }
  const r = await bucket("POST", name, data);
  if (!r.ok) { console.error("File store:", r.status); throw new HttpError(502, "The file could not be saved. Please try again."); }
}
async function get(name: string) {
  if (!online()) return readFile(path.join(DIR, name)).catch(() => null);
  const r = await bucket("GET", name);
  if (r.ok) return Buffer.from(await r.arrayBuffer());
  if (r.status === 400 || r.status === 404) return null; // Supabase answers 400 for a missing file
  console.error("File store:", r.status);
  throw new HttpError(502, "Our file store did not answer. Please try again.");
}
const MAX = 8 * 1024 * 1024;

function sniff(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  if (b.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]))) return "audio/webm";
  if (b.subarray(0, 4).toString() === "OggS") return "audio/ogg";
  if (b.subarray(4, 8).toString() === "ftyp") return "audio/mp4";
  if (b.subarray(0, 3).toString() === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0)) return "audio/mpeg";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WAVE") return "audio/wav";
  return null;
}

const KINDS = {
  document: { ok: (t: string) => !t.startsWith("audio/"), ask: "Please upload a JPG, PNG, WebP or PDF." },
  image: { ok: (t: string) => t.startsWith("image/"), ask: "Please upload a JPG, PNG or WebP photo." },
  audio: { ok: (t: string) => t.startsWith("audio/"), ask: "That recording could not be read. Please try again." },
};

// Files are encrypted on disk (AES-256-GCM). Losing FILE_KEY means losing the files, so keep it safe and never change it.
const MARK = Buffer.from("P50E1");
const key = () => createHash("sha256").update(`files:${process.env.FILE_KEY || process.env.JWT_SECRET}`).digest();
export function seal(data: Buffer) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  const body = Buffer.concat([c.update(data), c.final()]);
  return Buffer.concat([MARK, iv, c.getAuthTag(), body]);
}
/** Files saved before encryption was added have no mark, and are read as they are. */
export function unseal(b: Buffer) {
  if (!b.subarray(0, MARK.length).equals(MARK)) return b;
  const at = MARK.length, d = createDecipheriv("aes-256-gcm", key(), b.subarray(at, at + 12));
  d.setAuthTag(b.subarray(at + 12, at + 28));
  return Buffer.concat([d.update(b.subarray(at + 28)), d.final()]);
}

/** Saves an upload and returns the URL to store. The type is read from the bytes, not the name. */
export async function saveUpload(file: File, kind: keyof typeof KINDS = "document") {
  if (file.size > MAX) throw new HttpError(400, "That file is over 8 MB. Please choose a smaller one.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type || !KINDS[kind].ok(type)) throw new HttpError(400, KINDS[kind].ask);
  const name = `${randomUUID()}.${TYPES[type]}`;
  await put(name, seal(buf));
  return `/api/files/${name}`;
}

export async function readUpload(url: string) {
  const name = path.basename(url);
  const type = Object.entries(TYPES).find(([, ext]) => name.endsWith(`.${ext}`))?.[0];
  if (!/^[0-9a-f-]{36}\.\w+$/.test(name) || !type) throw new HttpError(404, "File not found.");
  const raw = await get(name);
  if (!raw) throw new HttpError(404, "File not found.");
  return { data: unseal(raw), type };
}

export async function removeUpload(url: string) {
  const name = path.basename(url);
  if (!online()) return rm(path.join(DIR, name), { force: true });
  const r = await bucket("DELETE", name);
  // Health papers must not be left behind without anyone knowing.
  if (!r.ok && r.status !== 400 && r.status !== 404) { console.error("File store could not delete", name, r.status); throw new HttpError(502, "The file could not be deleted. Please try again."); }
}
