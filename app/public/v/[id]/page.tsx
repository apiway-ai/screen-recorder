import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { APP_NAME } from "@/lib/app";
import { dateLabel, duration } from "@/lib/recorder/media";
import { countView, getRecording } from "@/lib/recorder/store";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const r = await getRecording((await params).id);
  return { title: r?.title ?? APP_NAME, robots: { index: false } };
}

/** A shared recording — open to anyone with the link (everything under /public is), not indexed. */
export default async function SharedRecording({ params }: Props) {
  const r = await getRecording((await params).id);
  if (!r) notFound();
  await countView(r.id);
  return (
    <main className="min-h-screen px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-[1100px]">
        <video src={`/public/v/${r.id}/video`} controls autoPlay playsInline className="w-full rounded-app-card bg-black shadow-app-card-soft" />
        <h1 className="mt-5 text-balance text-2xl font-semibold text-app-foreground">{r.title}</h1>
        <p className="mt-1 text-[13px] text-app-ink-muted">
          {dateLabel(r.createdAt)} · {duration(r.durationSec)} · {APP_NAME}
        </p>
        <a href={`/public/v/${r.id}/video`} download={`${r.title}.${r.mime === "video/mp4" ? "mp4" : "webm"}`} className="mt-4 inline-block text-[13px] text-app-foreground underline">
          Download
        </a>
      </div>
    </main>
  );
}
