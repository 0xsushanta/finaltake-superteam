"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle,
  Loader2,
  RotateCcw,
  Upload,
  X,
} from "lucide-react";
import Button from "@/components/ui/Button";
import { Flow } from "@/components/ui/Flow";
import {
  Progress,
  ProgressIndicator,
  ProgressLabel,
  ProgressTrack,
} from "@ui-sdk/react/progress";
import ThumbnailUploader from "@/components/video/ThumbnailUploader";
import {
  useCancelUpload,
  useConfirmVideoUpload,
  useRequestVideoUpload,
  type ConfirmedVideo,
  type UploadTicket,
  type VideoTypeValue,
} from "@/hooks/use-upload";
import { isAbortError, uploadWithProgress } from "@/lib/api-client";
import {
  formatFileSize,
  MAX_VIDEO_SIZE_BYTES,
  validateVideoUpload,
  VIDEO_ACCEPT,
} from "@/lib/upload-config";

type VideoUploaderProps = {
  projectId: string;
  type: VideoTypeValue;
};

type Phase =
  | "idle"
  | "requesting"
  | "uploading"
  | "confirming"
  | "cancelling"
  | "completed"
  | "error";

type Attempt = UploadTicket & { uploaded: boolean };

export default function VideoUploader({ projectId, type }: VideoUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<{ abort: () => void } | null>(null);
  const busyRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const attemptRef = useRef<Attempt | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [duration, setDuration] = useState<number | undefined>(undefined);
  const [confirmedVideo, setConfirmedVideo] = useState<ConfirmedVideo | null>(
    null,
  );

  const { mutateAsync: requestUpload } = useRequestVideoUpload();
  const { mutateAsync: confirmUpload } = useConfirmVideoUpload();
  const { mutateAsync: cancelUpload } = useCancelUpload();

  function updateAttempt(next: Attempt | null) {
    attemptRef.current = next;
    setAttempt(next);
  }

  // Read duration for metadata when the browser can decode the container. The
  // temporary object URL is always revoked, including on unmount.
  useEffect(() => {
    if (!file) {
      setDuration(undefined);
      return;
    }

    let objectUrl: string | null = null;
    const videoElement = document.createElement("video");
    videoElement.preload = "metadata";

    const cleanup = () => {
      videoElement.onloadedmetadata = null;
      videoElement.onerror = null;
      videoElement.removeAttribute("src");
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
        objectUrl = null;
      }
    };

    videoElement.onloadedmetadata = () => {
      const seconds = Math.round(videoElement.duration);
      if (Number.isFinite(seconds) && seconds > 0) setDuration(seconds);
      cleanup();
    };
    videoElement.onerror = cleanup;

    try {
      objectUrl = URL.createObjectURL(file);
      videoElement.src = objectUrl;
    } catch {
      cleanup();
    }

    return cleanup;
  }, [file]);

  // Abort an in-flight XHR if the component unmounts.
  useEffect(() => {
    return () => xhrRef.current?.abort();
  }, []);

  const isBusy =
    phase === "requesting" ||
    phase === "uploading" ||
    phase === "confirming" ||
    phase === "cancelling";

  function resetAll() {
    if (busyRef.current) return;
    updateAttempt(null);
    setFile(null);
    setConfirmedVideo(null);
    setPhase("idle");
    setProgress(0);
    setError("");
    setInfo("");
    setDuration(undefined);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    if (busyRef.current) {
      event.target.value = "";
      return;
    }

    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    // Abandoning a previous attempt should not leave an orphaned session.
    const previous = attemptRef.current;
    if (previous) {
      void cancelUpload(previous.uploadSessionId).catch(() => undefined);
    }

    const validation = validateVideoUpload(
      selected.name,
      selected.type,
      selected.size,
    );
    if (!validation.ok) {
      setFile(null);
      updateAttempt(null);
      setConfirmedVideo(null);
      setPhase("idle");
      setProgress(0);
      setError(validation.error);
      return;
    }

    setFile(selected);
    updateAttempt(null);
    setConfirmedVideo(null);
    setPhase("idle");
    setProgress(0);
    setError("");
    setInfo("");
  }

  async function startUpload() {
    if (!file || busyRef.current) return;

    busyRef.current = true;
    cancelRequestedRef.current = false;
    setError("");
    setInfo("");
    setConfirmedVideo(null);
    setProgress(0);
    setPhase("requesting");

    let currentAttempt: Attempt | null = null;

    try {
      const ticket = await requestUpload({
        projectId,
        type,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });

      if (cancelRequestedRef.current) {
        await cancelUpload(ticket.uploadSessionId).catch(() => undefined);
        setPhase("idle");
        setInfo("Upload cancelled.");
        return;
      }

      currentAttempt = { ...ticket, uploaded: false };
      updateAttempt(currentAttempt);
      setPhase("uploading");

      const xhr = uploadWithProgress({
        url: ticket.uploadUrl,
        method: ticket.method,
        headers: ticket.headers,
        file,
        onProgress: setProgress,
      });
      xhrRef.current = xhr;

      await xhr.promise;
      xhrRef.current = null;

      currentAttempt = { ...currentAttempt, uploaded: true };
      updateAttempt(currentAttempt);
      setPhase("confirming");

      const confirmed = await confirmUpload({
        projectId,
        uploadSessionId: currentAttempt.uploadSessionId,
        objectKey: currentAttempt.objectKey,
        type,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        duration,
      });

      setConfirmedVideo(confirmed);
      setProgress(100);
      setPhase("completed");
    } catch (err) {
      xhrRef.current = null;

      if (isAbortError(err) || cancelRequestedRef.current) {
        if (currentAttempt) {
          await cancelUpload(currentAttempt.uploadSessionId).catch(
            () => undefined,
          );
        }
        updateAttempt(null);
        setProgress(0);
        setPhase("idle");
        setInfo("Upload cancelled.");
        return;
      }

      setError(err instanceof Error ? err.message : "Upload failed");
      setPhase("error");
    } finally {
      xhrRef.current = null;
      busyRef.current = false;
    }
  }

  async function handleStartOver() {
    const current = attemptRef.current;
    if (current) {
      await cancelUpload(current.uploadSessionId).catch(() => undefined);
    }
    resetAll();
  }

  async function retryConfirmation() {
    const current = attemptRef.current;
    if (!current || !current.uploaded || !file || busyRef.current) return;

    busyRef.current = true;
    setError("");
    setPhase("confirming");

    try {
      const confirmed = await confirmUpload({
        projectId,
        uploadSessionId: current.uploadSessionId,
        objectKey: current.objectKey,
        type,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
        duration,
      });

      setConfirmedVideo(confirmed);
      setProgress(100);
      setPhase("completed");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to confirm upload");
      setPhase("error");
    } finally {
      busyRef.current = false;
    }
  }

  function handleCancel() {
    cancelRequestedRef.current = true;
    setPhase("cancelling");
    xhrRef.current?.abort();
  }

  async function handleRetry() {
    const current = attemptRef.current;
    if (current?.uploaded) {
      await retryConfirmation();
      return;
    }
    // A failed PUT may still have left a session (or a partially accepted
    // object). Cancel it before requesting a fresh key.
    if (current) {
      await cancelUpload(current.uploadSessionId).catch(() => undefined);
    }
    await startUpload();
  }

  const busyLabel =
    phase === "requesting"
      ? "Preparing upload..."
      : phase === "uploading"
        ? "Uploading…"
        : phase === "confirming"
          ? "Verifying upload..."
          : phase === "cancelling"
            ? "Cancelling..."
            : "Upload video";

  return (
    <div className="surface-card p-6">
      <div className="mb-5">
        <h3 className="font-display text-lg font-semibold text-ink">
          Upload {type === "RAW" ? "source footage" : "an editor cut"}
        </h3>
        <p className="mt-0.5 text-xs text-muted-ink">
          Choose a video file to attach to this project.
        </p>
      </div>

      {confirmedVideo ? (
        <div className="space-y-5">
          <div className="flex items-start gap-3 rounded-xl border border-signal bg-signal/40 p-4">
            <CheckCircle className="mt-0.5 h-5 w-5 shrink-0 text-signal-ink" />
            <div>
              <p className="text-sm font-semibold text-signal-ink">
                Upload complete and confirmed
              </p>
              <p className="mt-0.5 text-xs text-signal-ink/80">
                {confirmedVideo.fileName} ·{" "}
                {formatFileSize(Number(confirmedVideo.fileSize))}
              </p>
            </div>
          </div>

          {type === "EDITED" && (
            <ThumbnailUploader
              projectId={projectId}
              videoId={confirmedVideo.id}
            />
          )}

          {type === "RAW" ? (
            <Button variant="secondary" fullWidth onClick={resetAll}>
              Upload another video
            </Button>
          ) : (
            <Button
              href={`/projects/${projectId}`}
              variant="secondary"
              fullWidth
            >
              Back to project
            </Button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <Button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isBusy}
            variant="secondary"
            className="flex h-auto min-h-36 w-full cursor-pointer flex-col items-center gap-2 rounded-xl p-8 text-center disabled:cursor-not-allowed disabled:opacity-60"
          >
            <Upload className="h-8 w-8 text-muted-ink" />
            {file ? (
              <>
                <span
                  className="w-full min-w-0 truncate px-2 text-sm font-medium text-ink"
                  title={file.name}
                >
                  {file.name}
                </span>
                <span className="font-mono text-xs text-muted-ink">
                  {formatFileSize(file.size)}
                  {duration ? ` · ${formatDuration(duration)}` : ""}
                </span>
              </>
            ) : (
              <>
                <span className="text-sm text-soft-ink">
                  Select a video file
                </span>
                <span className="text-xs text-muted-ink">
                  MP4, MOV, WebM or MKV, up to{" "}
                  {formatFileSize(MAX_VIDEO_SIZE_BYTES)}
                </span>
              </>
            )}
          </Button>

          <input
            ref={fileInputRef}
            type="file"
            accept={VIDEO_ACCEPT}
            onChange={handleFileChange}
            className="hidden"
          />

          {file && !isBusy && (
            <Button
              type="button"
              onClick={phase === "error" ? handleStartOver : resetAll}
              variant="ghost"
              size="sm"
              className="px-0 text-xs text-muted-ink hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
              Remove file
            </Button>
          )}

          {(phase === "requesting" ||
            phase === "uploading" ||
            phase === "confirming" ||
            phase === "cancelling") && (
            <div className="space-y-2" aria-live="polite">
              <Progress
                value={
                  phase === "uploading"
                    ? progress
                    : phase === "confirming"
                      ? 100
                      : null
                }
              >
                <ProgressLabel className="sr-only">Video upload</ProgressLabel>
                <ProgressTrack className="block h-2 overflow-hidden rounded-full bg-panel">
                  <ProgressIndicator className="block h-full rounded-full bg-brand transition-all duration-300" />
                </ProgressTrack>
              </Progress>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-ink">
                <span className="inline-flex items-center gap-1.5">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  {busyLabel}
                </span>
                {phase === "uploading" && (
                  <span className="font-mono tabular-nums">
                    <Flow value={progress} />%
                  </span>
                )}
              </div>
            </div>
          )}

          {info && (
            <p
              className="rounded-xl bg-panel px-4 py-3 text-sm text-soft-ink"
              role="status"
            >
              {info}
            </p>
          )}

          {error && (
            <div
              className="flex items-start gap-2 rounded-xl border border-danger-stroke bg-danger-soft p-3 text-sm text-danger-ink"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <Button onClick={handleRetry} fullWidth disabled={!file || isBusy}>
              {phase === "requesting" ||
              phase === "uploading" ||
              phase === "confirming" ||
              phase === "cancelling" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : attempt?.uploaded ? (
                <RotateCcw className="h-4 w-4" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {attempt?.uploaded && phase === "error"
                ? "Retry confirmation"
                : busyLabel}
            </Button>

            {(phase === "requesting" || phase === "uploading") && (
              <Button variant="secondary" onClick={handleCancel}>
                Cancel
              </Button>
            )}

            {phase === "error" && (
              <Button variant="secondary" onClick={handleStartOver}>
                Start over
              </Button>
            )}
          </div>

          <p className="text-xs text-muted-ink">
            If an upload stops, retry it from the beginning.
          </p>
        </div>
      )}
    </div>
  );
}

function formatDuration(seconds: number): string {
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}
