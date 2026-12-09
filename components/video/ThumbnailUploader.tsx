"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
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
import {
  useCancelUpload,
  useConfirmThumbnailUpload,
  useRequestThumbnailUpload,
  type UploadTicket,
} from "@/hooks/use-upload";
import { isAbortError, uploadWithProgress } from "@/lib/api-client";
import {
  formatFileSize,
  MAX_THUMBNAIL_SIZE_BYTES,
  THUMBNAIL_ACCEPT,
  validateThumbnailUpload,
} from "@/lib/upload-config";

type ThumbnailUploaderProps = {
  projectId: string;
  videoId: string;
  embedded?: boolean;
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

export default function ThumbnailUploader({
  projectId,
  videoId,
  embedded = false,
}: ThumbnailUploaderProps) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const xhrRef = useRef<{ abort: () => void } | null>(null);
  const busyRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const attemptRef = useRef<Attempt | null>(null);

  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [attempt, setAttempt] = useState<Attempt | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState("");
  const [completed, setCompleted] = useState(false);

  const { mutateAsync: requestUpload } = useRequestThumbnailUpload();
  const { mutateAsync: confirmUpload } = useConfirmThumbnailUpload();
  const { mutateAsync: cancelUpload } = useCancelUpload();

  function updateAttempt(next: Attempt | null) {
    attemptRef.current = next;
    setAttempt(next);
  }

  // Create and always revoke the temporary browser object URL used for preview.
  useEffect(() => {
    if (!file) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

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
    setCompleted(false);
    setPhase("idle");
    setProgress(0);
    setError("");
    if (inputRef.current) inputRef.current.value = "";
  }

  function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    if (busyRef.current) {
      event.target.value = "";
      return;
    }

    const selected = event.target.files?.[0];
    event.target.value = "";
    if (!selected) return;

    const previous = attemptRef.current;
    if (previous) {
      void cancelUpload(previous.uploadSessionId).catch(() => undefined);
    }

    const validation = validateThumbnailUpload(
      selected.name,
      selected.type,
      selected.size,
    );
    if (!validation.ok) {
      setFile(null);
      updateAttempt(null);
      setCompleted(false);
      setPhase("idle");
      setProgress(0);
      setError(validation.error);
      return;
    }

    setFile(selected);
    updateAttempt(null);
    setCompleted(false);
    setPhase("idle");
    setProgress(0);
    setError("");
  }

  async function startUpload() {
    if (!file || busyRef.current) return;

    busyRef.current = true;
    cancelRequestedRef.current = false;
    setError("");
    setCompleted(false);
    setProgress(0);
    setPhase("requesting");

    let currentAttempt: Attempt | null = null;

    try {
      const ticket = await requestUpload({
        projectId,
        videoId,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });

      if (cancelRequestedRef.current) {
        await cancelUpload(ticket.uploadSessionId).catch(() => undefined);
        setPhase("idle");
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

      await confirmUpload({
        projectId,
        videoId,
        uploadSessionId: currentAttempt.uploadSessionId,
        objectKey: currentAttempt.objectKey,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });

      setProgress(100);
      setCompleted(true);
      setPhase("completed");
      router.refresh();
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
        return;
      }

      setError(err instanceof Error ? err.message : "Thumbnail upload failed");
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
    if (!current?.uploaded || !file || busyRef.current) return;

    busyRef.current = true;
    setError("");
    setPhase("confirming");

    try {
      await confirmUpload({
        projectId,
        videoId,
        uploadSessionId: current.uploadSessionId,
        objectKey: current.objectKey,
        fileName: file.name,
        fileSize: file.size,
        mimeType: file.type,
      });
      setProgress(100);
      setCompleted(true);
      setPhase("completed");
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to confirm thumbnail",
      );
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
    if (current) {
      await cancelUpload(current.uploadSessionId).catch(() => undefined);
    }
    await startUpload();
  }

  const busyLabel =
    phase === "requesting"
      ? "Preparing..."
      : phase === "uploading"
        ? "Uploading…"
        : phase === "confirming"
          ? "Verifying..."
          : phase === "cancelling"
            ? "Cancelling..."
            : "Upload thumbnail";

  return (
    <div
      className={
        embedded ? "rounded-xl bg-panel p-4" : "rounded-2xl bg-panel p-5"
      }
    >
      {!embedded && (
        <div className="mb-4">
          <h4 className="font-display text-base font-semibold text-ink">
            Video thumbnail
          </h4>
          <p className="mt-0.5 text-xs text-muted-ink">
            Optional. JPG, PNG or WEBP up to{" "}
            {formatFileSize(MAX_THUMBNAIL_SIZE_BYTES)}.
          </p>
        </div>
      )}

      {completed ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2 rounded-xl border border-signal bg-signal/40 p-3">
            <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-signal-ink" />
            <p className="text-sm font-medium text-signal-ink">
              Thumbnail saved
            </p>
          </div>
          <Button variant="secondary" fullWidth onClick={resetAll}>
            Replace thumbnail
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          <Button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={isBusy}
            variant="secondary"
            className="flex h-auto w-full items-center justify-start gap-3 rounded-xl bg-surface p-3 text-left disabled:cursor-not-allowed disabled:opacity-60"
          >
            {previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected thumbnail preview"
                className="h-14 w-24 shrink-0 rounded-lg border border-stroke object-cover"
              />
            ) : (
              <span className="flex h-14 w-24 shrink-0 items-center justify-center rounded-lg border border-stroke bg-panel">
                <Upload className="h-5 w-5 text-muted-ink" />
              </span>
            )}
            <span className="min-w-0">
              {file ? (
                <>
                  <span className="block truncate text-sm font-medium text-ink">
                    {file.name}
                  </span>
                  <span className="mt-0.5 block font-mono text-xs text-muted-ink">
                    {formatFileSize(file.size)}
                  </span>
                </>
              ) : (
                <>
                  <span className="block text-sm text-soft-ink">
                    Select a thumbnail image
                  </span>
                  <span className="mt-0.5 block text-xs text-muted-ink">
                    It will be attached to this edited video.
                  </span>
                </>
              )}
            </span>
          </Button>

          <input
            ref={inputRef}
            type="file"
            accept={THUMBNAIL_ACCEPT}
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
              Remove image
            </Button>
          )}

          {isBusy && (
            <div className="space-y-1.5" aria-live="polite">
              <Progress
                value={
                  phase === "uploading"
                    ? progress
                    : phase === "confirming"
                      ? 100
                      : null
                }
              >
                <ProgressLabel className="sr-only">
                  Thumbnail upload
                </ProgressLabel>
                <ProgressTrack className="block h-1.5 overflow-hidden rounded-full bg-stroke">
                  <ProgressIndicator className="block h-full rounded-full bg-brand transition-all duration-300" />
                </ProgressTrack>
              </Progress>
              <p className="flex items-center gap-1.5 text-xs text-muted-ink">
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                {busyLabel}
                {phase === "uploading" && (
                  <span className="font-mono tabular-nums">
                    <Flow value={progress} />%
                  </span>
                )}
              </p>
            </div>
          )}

          {error && (
            <div
              className="flex items-start gap-2 rounded-xl border border-danger-stroke bg-danger-soft p-3 text-xs text-danger-ink"
              role="alert"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex gap-2">
            <Button
              onClick={handleRetry}
              fullWidth
              size="sm"
              disabled={!file || isBusy}
            >
              {isBusy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : attempt?.uploaded && phase === "error" ? (
                <RotateCcw className="h-4 w-4" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              {attempt?.uploaded && phase === "error"
                ? "Retry confirmation"
                : busyLabel}
            </Button>

            {(phase === "requesting" || phase === "uploading") && (
              <Button variant="secondary" size="sm" onClick={handleCancel}>
                Cancel
              </Button>
            )}

            {phase === "error" && (
              <Button variant="secondary" size="sm" onClick={handleStartOver}>
                Start over
              </Button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
