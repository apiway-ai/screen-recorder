/**
 * POST /record/upload?id=<id>&part=<n> — one part of a recording (raw bytes, up to 4 MB), in order.
 * Parts, not one request: a five-minute video in one body is what proxies refuse.
 */
import { NextResponse } from "next/server";

import { PART_BYTES } from "@/lib/recorder/media";
import { appendPart } from "@/lib/recorder/store";
import { requireViewer } from "@/lib/viewer";

export async function POST(request: Request) {
  await requireViewer();
  const q = new URL(request.url).searchParams;
  const bytes = new Uint8Array(await request.arrayBuffer());
  if (!bytes.length || bytes.length > PART_BYTES) return NextResponse.json({ error: "bad-part" }, { status: 400 });
  const r = await appendPart(q.get("id") ?? "", Number(q.get("part")), bytes);
  if (r === "too-big") return NextResponse.json({ error: "too-big" }, { status: 413 });
  if (r === "bad") return NextResponse.json({ error: "bad-part" }, { status: 400 });
  return NextResponse.json({ bytes: r });
}
