"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import Button from "@/components/ui/Button";
import ThumbnailUploader from "@/components/video/ThumbnailUploader";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatFileSize, MAX_THUMBNAIL_SIZE_BYTES } from "@/lib/upload-config";
import {
  validatePublishCaption,
  validatePublishDescription,
} from "@/lib/publishing-details";

type Props = {
  projectId: string;
  caption: string | null;
  description: string | null;
  videoId: string | null;
  thumbnailKey: string | null;
  editable: boolean;
};

export default function PublishingDetails({
  projectId,
  caption: initialCaption,
  description: initialDescription,
  videoId,
  thumbnailKey,
  editable,
}: Props) {
  const router = useRouter();
  const [caption, setCaption] = useState(initialCaption ?? "");
  const [description, setDescription] = useState(initialDescription ?? "");
  const [savedCaption, setSavedCaption] = useState(initialCaption ?? "");
  const [savedDescription, setSavedDescription] = useState(
    initialDescription ?? "",
  );
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(Boolean(thumbnailKey));
  const [hasThumbnail, setHasThumbnail] = useState(Boolean(thumbnailKey));
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    setHasThumbnail(Boolean(thumbnailKey));
    if (!thumbnailKey || !videoId) {
      setImageUrl(null);
      setPreviewLoading(false);
      return;
    }
    setPreviewLoading(true);
    const controller = new AbortController();
    fetch(`/api/projects/${projectId}/thumbnail?videoId=${videoId}`, {
      signal: controller.signal,
    })
      .then((response) => (response.ok ? response.json() : null))
      .then((data: { url?: string } | null) => {
        if (!controller.signal.aborted) {
          setImageUrl(data?.url ?? null);
          setPreviewLoading(false);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setImageUrl(null);
          setPreviewLoading(false);
        }
      });
    return () => controller.abort();
  }, [projectId, videoId, thumbnailKey]);

  async function saveDetails(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    const validation =
      validatePublishCaption(caption) ??
      validatePublishDescription(description);
    if (validation) {
      setError(validation);
      return;
    }
    setSaving(true);
    try {
      const response = await fetch(
        `/api/projects/${projectId}/publishing-details`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ caption, description }),
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          getApiErrorMessage(payload, "Could not save publishing details"),
        );
      setSavedCaption(payload.publishCaption);
      setSavedDescription(payload.publishDescription ?? "");
      setNotice("Publishing details saved");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save publishing details",
      );
    } finally {
      setSaving(false);
    }
  }

  async function removeThumbnail() {
    if (!videoId) return;
    setError("");
    setNotice("");
    setRemoving(true);
    try {
      const response = await fetch(
        `/api/projects/${projectId}/thumbnail?videoId=${videoId}`,
        {
          method: "DELETE",
        },
      );
      const payload = await response.json().catch(() => null);
      if (!response.ok)
        throw new Error(
          getApiErrorMessage(payload, "Could not remove thumbnail"),
        );
      setHasThumbnail(false);
      setImageUrl(null);
      setNotice("Thumbnail removed");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not remove thumbnail",
      );
    } finally {
      setRemoving(false);
    }
  }

  const dirty = caption !== savedCaption || description !== savedDescription;

  return (
    <section
      className="surface-card mb-6 p-5"
      aria-labelledby="publishing-details-title"
    >
      <h2
        id="publishing-details-title"
        className="mb-4 font-display text-lg font-semibold text-ink"
      >
        Publishing details
      </h2>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(15rem,0.8fr)]">
        {editable ? (
          <form onSubmit={saveDetails} className="space-y-4">
            <Field name="caption" className="space-y-1.5">
              <FieldLabel className="block text-sm font-medium text-ink">
                Caption
              </FieldLabel>
              <Input
                required
                maxLength={100}
                value={caption}
                onValueChange={(value) => {
                  setCaption(value);
                  setNotice("");
                }}
                className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Title shown on YouTube"
              />
            </Field>
            <Field name="publishDescription" className="space-y-1.5">
              <FieldLabel className="block text-sm font-medium text-ink">
                Description <span className="text-muted-ink">(optional)</span>
              </FieldLabel>
              <Textarea
                rows={4}
                maxLength={5000}
                value={description}
                onValueChange={(value) => {
                  setDescription(value);
                  setNotice("");
                }}
                className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
                placeholder="Description shown on YouTube"
              />
            </Field>
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="submit"
                size="sm"
                disabled={saving || !dirty}
                loading={saving}
              >
                Save details
              </Button>
              {notice && (
                <p className="text-xs text-soft-ink" role="status">
                  {notice}
                </p>
              )}
            </div>
            {error && (
              <p className="text-xs text-danger-ink" role="alert">
                {error}
              </p>
            )}
          </form>
        ) : (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-muted-ink">Caption</p>
              <p className="mt-1 text-ink">
                {initialCaption || "No caption saved"}
              </p>
            </div>
            <div>
              <p className="text-muted-ink">Description</p>
              <p className="mt-1 whitespace-pre-wrap text-ink">
                {initialDescription || "No description"}
              </p>
            </div>
          </div>
        )}
        <div className="min-w-0">
          <p className="mb-2 text-sm font-medium text-ink">
            Thumbnail{" "}
            <span className="font-normal text-muted-ink">(optional)</span>
          </p>
          {editable && videoId && (
            <p className="mb-3 text-xs text-muted-ink">
              JPG, PNG or WEBP up to {formatFileSize(MAX_THUMBNAIL_SIZE_BYTES)}.
            </p>
          )}
          {hasThumbnail && (
            <div className="mb-3">
              {imageUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={imageUrl}
                  alt="Current video thumbnail"
                  className="aspect-video w-full max-w-sm rounded-xl border border-stroke object-cover"
                />
              ) : previewLoading ? (
                <p className="text-xs text-muted-ink">Loading thumbnail…</p>
              ) : (
                <p className="text-xs text-muted-ink">
                  Thumbnail saved. Preview unavailable.
                </p>
              )}
              {editable && videoId && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={removing}
                  onClick={removeThumbnail}
                  className="mt-2 px-0"
                >
                  {removing ? "Removing…" : "Remove thumbnail"}
                </Button>
              )}
            </div>
          )}
          {editable && videoId && (
            <ThumbnailUploader
              key={`${videoId}:${thumbnailKey ?? "none"}`}
              projectId={projectId}
              videoId={videoId}
              embedded
            />
          )}
          {!videoId && (
            <p className="text-sm text-muted-ink">
              Upload an editor cut to add a thumbnail.
            </p>
          )}
          {!editable && !hasThumbnail && videoId && (
            <p className="text-sm text-muted-ink">No thumbnail</p>
          )}
        </div>
      </div>
    </section>
  );
}
