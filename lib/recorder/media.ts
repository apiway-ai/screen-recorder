/**
 * The recorder's pure rules — shared by the browser (Recorder.tsx) and the server (the upload and video routes).
 * No imports: this file runs on both sides.
 */

/** One recording at most: what Apiway keeps per video (40 MB) after base64, with room to spare. */
export const MAX_BYTES = 35 * 1024 * 1024;
/** Five minutes at the bitrate below stays under MAX_BYTES. */
export const MAX_SECONDS = 5 * 60;
/** Screen text compresses well; 0.8 Mbit/s keeps it readable at 1080p. */
export const VIDEO_BITS = 800_000;
/** The browser sends the file in parts this big, so no proxy refuses one large request. */
export const PART_BYTES = 4 * 1024 * 1024;

/**
 * The first format the browser can record, always with an audio codec named: a container picked without one
 * records silence (a classic MediaRecorder trap). '' = let the browser choose.
 */
export function pickMime(isSupported: (mime: string) => boolean): string {
  // MP4 first: it plays and seeks everywhere (Safari, phones); Chrome records it since version 126.
  const candidates = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus"];
  return candidates.find((m) => isSupported(m)) ?? "";
}

/** The stored file's type: the container without its codecs. */
export function baseMime(mime: string): "video/webm" | "video/mp4" {
  return mime.startsWith("video/mp4") ? "video/mp4" : "video/webm";
}

const ALPHABET = "23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ";

/** A share id: 12 characters, about 70 bits — not guessable, short enough for a link. */
export function newId(random: (n: number) => Uint8Array = (n) => crypto.getRandomValues(new Uint8Array(n))): string {
  return Array.from(random(12), (b) => ALPHABET[b % ALPHABET.length]).join("");
}

export const isId = (s: string) => /^[2-9a-zA-HJ-NP-Z]{12}$/.test(s);

/** A Range header against a file of `size` bytes: the bytes to send, null when there is none, "bad" when it is unusable. */
export function parseRange(header: string | null, size: number): { start: number; end: number } | null | "bad" {
  if (!header) return null;
  const m = /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return "bad";
  let start: number;
  let end: number;
  if (!m[1]) {
    start = Math.max(0, size - Number(m[2]));
    end = size - 1;
  } else {
    start = Number(m[1]);
    end = m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  }
  return start > end || start >= size ? "bad" : { start, end };
}

/** «2:05» */
export function duration(seconds: number | null): string {
  if (seconds == null || !Number.isFinite(seconds)) return "";
  const s = Math.round(seconds);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** «Dec 5, 2026» — the same on the server and in the browser (a locale-dependent date breaks hydration). */
export function dateLabel(iso: string): string {
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}
