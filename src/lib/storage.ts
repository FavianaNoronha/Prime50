import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { HttpError } from "./api";

// Health documents stay outside /public and are only served by /api/files after an access check.
// This uses the local disk. On a host without a permanent disk, swap these for S3 or Supabase Storage.
const DIR = path.join(process.cwd(), "storage");
const TYPES: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "application/pdf": "pdf" };
const MAX = 8 * 1024 * 1024;

function sniff(b: Buffer) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return "image/jpeg";
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return "image/png";
  if (b.subarray(0, 4).toString() === "RIFF" && b.subarray(8, 12).toString() === "WEBP") return "image/webp";
  if (b.subarray(0, 5).toString() === "%PDF-") return "application/pdf";
  return null;
}

/** Saves an upload and returns the URL to store. The type is read from the bytes, not the name. */
export async function saveUpload(file: File, imagesOnly = false) {
  if (file.size > MAX) throw new HttpError(400, "That file is over 8 MB. Please choose a smaller one.");
  const buf = Buffer.from(await file.arrayBuffer());
  const type = sniff(buf);
  if (!type || (imagesOnly && type === "application/pdf"))
    throw new HttpError(400, imagesOnly ? "Please upload a JPG, PNG or WebP photo." : "Please upload a JPG, PNG, WebP or PDF.");
  await mkdir(DIR, { recursive: true });
  const name = `${randomUUID()}.${TYPES[type]}`;
  await writeFile(path.join(DIR, name), buf);
  return `/api/files/${name}`;
}

export async function readUpload(url: string) {
  const name = path.basename(url);
  const type = Object.entries(TYPES).find(([, ext]) => name.endsWith(`.${ext}`))?.[0];
  if (!/^[0-9a-f-]{36}\.\w+$/.test(name) || !type) throw new HttpError(404, "File not found.");
  try {
    return { data: await readFile(path.join(DIR, name)), type };
  } catch {
    throw new HttpError(404, "File not found.");
  }
}
