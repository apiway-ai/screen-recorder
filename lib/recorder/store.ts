/**
 * Recordings: a row in the app's database and the video itself.
 * On Apiway the video is kept by Apiway for good (apiway.files); elsewhere it is a file in `.data/recordings/`
 * (mount that folder as a volume on a self-hosted server, or the videos go with the container).
 */
import { mkdir, open, readFile, rename, rm, stat } from "node:fs/promises";
import path from "node:path";

import { apiway } from "@/apiway-kit/sdk";
import { one, query } from "@/lib/db";

import { baseMime, isId, MAX_BYTES } from "./media";

export type Recording = { id: string; title: string; mime: string; bytes: number; durationSec: number | null; fileId: string | null; views: number; createdAt: string };

const DIR = path.join(process.cwd(), ".data", "recordings");
const partPath = (id: string) => path.join(DIR, `${id}.part`);
export const localPath = (id: string) => path.join(DIR, id);

const row = (r: Record<string, unknown>): Recording => ({
  id: String(r.id),
  title: String(r.title ?? ""),
  mime: String(r.mime),
  bytes: Number(r.bytes ?? 0),
  durationSec: r.duration_sec == null ? null : Number(r.duration_sec),
  fileId: (r.file_id as string | null) ?? null,
  views: Number(r.views ?? 0),
  createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
});

/** One part of an upload, in order: part 0 starts the file. Returns the bytes so far, or an error word. */
export async function appendPart(id: string, part: number, bytes: Uint8Array): Promise<number | "bad" | "too-big"> {
  if (!isId(id) || !Number.isInteger(part) || part < 0) return "bad";
  await mkdir(DIR, { recursive: true });
  const file = partPath(id);
  const before = part === 0 ? 0 : await stat(file).then((s) => s.size, () => -1);
  if (before < 0) return "bad";
  if (before + bytes.length > MAX_BYTES) {
    await rm(file, { force: true });
    return "too-big";
  }
  const fh = await open(file, part === 0 ? "w" : "a");
  try {
    await fh.write(bytes);
  } finally {
    await fh.close();
  }
  return before + bytes.length;
}

/** The upload is complete: keep the video (on Apiway — with Apiway) and add the recording. */
export async function finishUpload(input: { id: string; title: string; mime: string; durationSec: number | null }): Promise<Recording | null> {
  if (!isId(input.id)) return null;
  const file = partPath(input.id);
  const size = await stat(file).then((s) => s.size, () => 0);
  if (!size) return null;
  const mime = baseMime(input.mime);
  let fileId: string | null = null;
  if (apiway.connected()) {
    const kept = await apiway.files.upload({ name: `${input.id}.${mime === "video/mp4" ? "mp4" : "webm"}`, contentType: mime, base64: (await readFile(file)).toString("base64") });
    fileId = kept.id;
    await rm(file, { force: true });
  } else {
    await rename(file, localPath(input.id));
  }
  const title = input.title.trim().slice(0, 200) || "Untitled recording";
  const r = await one(
    `insert into recordings (id, title, mime, bytes, duration_sec, file_id) values ($1, $2, $3, $4, $5, $6) returning *`,
    [input.id, title, mime, size, input.durationSec, fileId],
  );
  return r ? row(r) : null;
}

export async function listRecordings(): Promise<Recording[]> {
  return (await query(`select * from recordings order by created_at desc limit 500`)).map(row);
}

export async function getRecording(id: string): Promise<Recording | null> {
  if (!isId(id)) return null;
  const r = await one(`select * from recordings where id = $1`, [id]);
  return r ? row(r) : null;
}

export async function countView(id: string): Promise<void> {
  await query(`update recordings set views = views + 1 where id = $1`, [id]);
}

export async function renameRecording(id: string, title: string): Promise<void> {
  const clean = title.trim().slice(0, 200);
  if (clean) await query(`update recordings set title = $2 where id = $1`, [id, clean]);
}

/** Removes the row and the local file. A video kept by Apiway stays in the app's files (Apiway has no delete yet). */
export async function deleteRecording(id: string): Promise<void> {
  if (!isId(id)) return;
  await query(`delete from recordings where id = $1`, [id]);
  await rm(localPath(id), { force: true });
}
