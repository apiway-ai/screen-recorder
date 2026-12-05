"use client";

import { useState } from "react";

import { btn, btnGhost, card, ConfirmDialog, Dialog, input, RowMenu, useToast } from "@/apiway-kit/design-system";
import { deleteAction, renameAction } from "@/lib/recorder/actions";
import { dateLabel, duration } from "@/lib/recorder/media";
import type { Recording } from "@/lib/recorder/store";

/** One recording: the video, its title, «Copy link»; the ⋯ menu renames or deletes it. */
export function RecordingCard({ recording: r }: { recording: Recording }) {
  const [renaming, setRenaming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [title, setTitle] = useState(r.title);
  const toast = useToast();
  const path = `/public/v/${r.id}`;

  return (
    <div className={card + " flex flex-col gap-3"}>
      <video src={`${path}/video`} preload="metadata" controls playsInline className="aspect-video w-full rounded-app-lg bg-black object-contain" />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <a href={path} target="_blank" rel="noreferrer" className="block truncate text-[14px] font-medium text-app-foreground hover:underline">{r.title}</a>
          <p className="text-[12px] text-app-ink-muted">
            {dateLabel(r.createdAt)} · {duration(r.durationSec)} · {r.views} {r.views === 1 ? "view" : "views"}
          </p>
        </div>
        <RowMenu items={[{ label: "Rename", onSelect: () => setRenaming(true) }, { label: "Delete", danger: true, onSelect: () => setDeleting(true) }]} />
      </div>
      <button type="button" className={btnGhost} onClick={() => navigator.clipboard.writeText(location.origin + path).then(() => toast("Link copied"))}>
        Copy link
      </button>

      <Dialog
        open={renaming}
        title="Rename"
        size="question"
        onClose={() => setRenaming(false)}
        footer={
          <button type="button" className={btn} onClick={() => renameAction(r.id, title).then(() => setRenaming(false))}>
            Save
          </button>
        }
      >
        <input className={input} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      </Dialog>
      <ConfirmDialog
        open={deleting}
        title="Delete this recording?"
        description="The link stops working. This cannot be undone."
        onConfirm={() => deleteAction(r.id)}
        onClose={() => setDeleting(false)}
      />
    </div>
  );
}
