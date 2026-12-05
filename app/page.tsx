import Link from "next/link";

import { btn, pageHeading } from "@/apiway-kit/design-system";
import { RecordingCard } from "@/components/recorder/RecordingCard";
import { Shell } from "@/components/Shell";
import { listRecordings } from "@/lib/recorder/store";

/** My recordings: each one a card with its link, newest first. */
export default async function Home() {
  const recordings = await listRecordings();
  return (
    <Shell active="home" action={<Link className={btn} href="/record">New recording</Link>}>
      <h1 className={pageHeading}>My recordings</h1>
      {recordings.length ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recordings.map((r) => (
            <RecordingCard key={r.id} recording={r} />
          ))}
        </div>
      ) : (
        <div className="rounded-app-card bg-white px-5 py-10 text-center shadow-app-card-soft">
          <p className="mb-4 text-[14px] text-app-ink-muted">Record your screen, camera and voice, and share it by a link.</p>
          <Link className={btn} href="/record">Record your first video</Link>
        </div>
      )}
    </Shell>
  );
}
