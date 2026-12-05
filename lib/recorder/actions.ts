"use server";

import { revalidatePath } from "next/cache";

import { deleteRecording, renameRecording } from "@/lib/recorder/store";
import { requireViewer } from "@/lib/viewer";

export async function renameAction(id: string, title: string): Promise<void> {
  await requireViewer();
  await renameRecording(id, title);
  revalidatePath("/");
}

export async function deleteAction(id: string): Promise<void> {
  await requireViewer();
  await deleteRecording(id);
  revalidatePath("/");
}
