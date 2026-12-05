/**
 * GET /public/v/<id>/video — the recording's bytes, open to anyone with the link (everything under /public is).
 * Kept by Apiway: a redirect to its fresh signed address. Kept locally: the file, with Range so the player can seek.
 */
import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";

import { apiway } from "@/apiway-kit/sdk";
import { parseRange } from "@/lib/recorder/media";
import { getRecording, localPath } from "@/lib/recorder/store";

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const rec = await getRecording((await params).id);
  if (!rec) return new Response("Not found", { status: 404 });
  if (rec.fileId) {
    const file = await apiway.files.get(rec.fileId);
    return Response.redirect(file.url, 302);
  }
  const file = localPath(rec.id);
  const size = await stat(file).then((s) => s.size, () => 0);
  if (!size) return new Response("Not found", { status: 404 });
  const range = parseRange(request.headers.get("range"), size);
  if (range === "bad") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const { start, end } = range ?? { start: 0, end: size - 1 };
  const body = Readable.toWeb(createReadStream(file, { start, end })) as ReadableStream;
  return new Response(body, {
    status: range ? 206 : 200,
    headers: {
      "Content-Type": rec.mime,
      "Content-Length": String(end - start + 1),
      "Accept-Ranges": "bytes",
      ...(range ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
      "Cache-Control": "private, max-age=3600",
    },
  });
}
