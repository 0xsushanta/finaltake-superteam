"use client";

import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@ui-sdk/react/alert-dialog";
import { getApiErrorMessage } from "@/lib/api-client";

export default function DeleteVideoButton({
  videoId,
  fileName,
}: {
  videoId: string;
  fileName: string;
}) {
  const router = useRouter();

  async function deleteVideo() {
    const response = await fetch(`/api/videos/${videoId}`, {
      method: "DELETE",
    });
    const payload = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(getApiErrorMessage(payload, "Could not delete video"));
    }
    router.refresh();
  }

  return (
    <AlertDialog pendingAnnouncement={`Deleting ${fileName}`}>
      <AlertDialogTrigger
        aria-label={`Delete ${fileName}`}
        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-muted-ink transition hover:bg-danger-soft hover:text-danger-ink focus-visible:outline-2 focus-visible:outline-brand"
      >
        <Trash2 className="h-4 w-4" />
      </AlertDialogTrigger>
      <AlertDialogBackdrop className="fixed inset-0 z-40 bg-black/70" />
      <AlertDialogContent className="fixed left-1/2 top-1/2 z-50 w-[min(28rem,calc(100vw-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-stroke bg-surface p-6 shadow-2xl">
        <AlertDialogTitle className="font-display text-lg font-semibold text-ink">
          Delete {fileName}?
        </AlertDialogTitle>
        <AlertDialogDescription className="mt-2 text-sm text-soft-ink">
          This removes the video from the project for everyone. It cannot be
          undone.
        </AlertDialogDescription>
        <AlertDialogClose
          value="confirm"
          action={deleteVideo}
          data-agent-confirm={`Permanently deletes ${fileName} from the project`}
          render={(props, state) => (
            <div className="mt-6 space-y-4">
              {state.error instanceof Error && (
                <p role="alert" className="text-sm text-danger-ink">
                  {state.error.message}
                </p>
              )}
              <div className="flex justify-end gap-3">
                <AlertDialogClose className="rounded-xl border border-stroke px-4 py-2 text-sm text-ink hover:bg-panel">
                  Cancel
                </AlertDialogClose>
                <button
                  {...props}
                  className="rounded-xl border border-danger-stroke bg-danger-soft px-4 py-2 text-sm font-medium text-danger-ink hover:bg-danger-soft/80 focus-visible:outline-2 focus-visible:outline-brand"
                >
                  {state.pending ? "Deleting…" : "Delete video"}
                </button>
              </div>
            </div>
          )}
        />
      </AlertDialogContent>
    </AlertDialog>
  );
}
