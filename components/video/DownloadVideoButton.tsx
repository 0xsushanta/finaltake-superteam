"use client";

import { useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { useDownloadVideo } from "@/hooks/use-projects";

export default function DownloadVideoButton({
  projectId,
  videoId,
  label = "Download",
}: {
  projectId?: string;
  videoId: string;
  label?: string;
}) {
  const { mutateAsync: getDownloadUrl, isPending } = useDownloadVideo();
  const [error, setError] = useState("");

  async function handleDownload() {
    if (isPending) return;
    setError("");

    try {
      const payload = await getDownloadUrl({ videoId, projectId });

      const opened = window.open(payload.url, "_blank", "noopener,noreferrer");
      if (!opened) window.location.assign(payload.url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Download failed");
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      <button
        type="button"
        onClick={handleDownload}
        disabled={isPending}
        className="inline-flex items-center gap-1 text-xs font-medium text-brand transition hover:text-brand-dark disabled:opacity-50"
      >
        {isPending ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : (
          <Download className="h-3.5 w-3.5" />
        )}
        {isPending ? "Preparing..." : label}
      </button>
      {error && <span className="max-w-[12rem] text-right text-[0.65rem] text-danger">{error}</span>}
    </div>
  );
}
