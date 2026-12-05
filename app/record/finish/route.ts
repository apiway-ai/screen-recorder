/** POST /record/finish { id, title, mime, durationSec } — the upload is complete: keep the video, answer with its link. */
import { NextResponse } from "next/server";

import { apiway } from "@/apiway-kit/sdk";
import { finishUpload } from "@/lib/recorder/store";
import { requireViewer } from "@/lib/viewer";

export async function POST(request: Request) {
  await requireViewer();
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  try {
    const rec = await finishUpload({
      id: String(b.id ?? ""),
      title: String(b.title ?? ""),
      mime: String(b.mime ?? ""),
      durationSec: typeof b.durationSec === "number" && Number.isFinite(b.durationSec) ? b.durationSec : null,
    });
    if (!rec) return NextResponse.json({ error: "not-found" }, { status: 404 });
    return NextResponse.json({ id: rec.id, link: `/public/v/${rec.id}` });
  } catch (e) {
    await apiway.reportError(e, { path: "/record/finish" }).catch(() => {});
    return NextResponse.json({ error: "failed" }, { status: 502 });
  }
}
