import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes, randomUUID } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "./api";

// Health documents stay outside /public and are only served by /api/files after an access check.
// This uses the local disk. On a host without a permanent disk, swap these for S3 or Supabase Storage.
const DIR = process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
const TYPES: Record<string, string> = {
  "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf",
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/mpeg": "mp3", "audio/wav": "wav",
};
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
  await mkdir(DIR, { recursive: true });
  const name = `${randomUUID()}.${TYPES[type]}`;
  await writeFile(path.join(DIR, name), seal(buf), { mode: 0o600 });
  return `/api/files/${name}`;
}

export async function readUpload(url: string) {
  const name = path.basename(url);
  const type = Object.entries(TYPES).find(([, ext]) => name.endsWith(`.${ext}`))?.[0];
  if (!/^[0-9a-f-]{36}\.\w+$/.test(name) || !type) throw new HttpError(404, "File not found.");
  const raw = await readFile(path.join(DIR, name)).catch(() => { throw new HttpError(404, "File not found."); });
  return { data: unseal(raw), type };
}

export const removeUpload = (url: string) => rm(path.join(DIR, path.basename(url)), { force: true });
