"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Youtube, Loader2 } from "lucide-react";
import { usePublishProject } from "@/hooks/use-projects";
import Button from "@/components/ui/Button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from "@ui-sdk/react/select";
import {
  YOUTUBE_VISIBILITIES,
  type YouTubeVisibility,
} from "@/lib/publishing-details";

const visibilityLabels: Record<YouTubeVisibility, string> = {
  public: "Public",
  unlisted: "Unlisted",
  private: "Private",
};

export default function PublishButton({
  projectId,
  hasCaption,
  hasGoogleAccess,
  retry,
}: {
  projectId: string;
  hasCaption: boolean;
  hasGoogleAccess: boolean;
  retry: boolean;
}) {
  const router = useRouter();
  const { mutateAsync: publishProject, isPending } =
    usePublishProject(projectId);
  const [error, setError] = useState("");
  const [visibility, setVisibility] = useState<YouTubeVisibility>("public");

  async function handlePublish() {
    setError("");

    try {
      await publishProject(visibility);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Publishing failed");
      router.refresh();
    }
  }

  return (
    <div className="flex flex-col items-end gap-1">
      {hasGoogleAccess ? (
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Select
            items={YOUTUBE_VISIBILITIES.map((value) => ({
              value,
              label: visibilityLabels[value],
            }))}
            value={visibility}
            onValueChange={(value) => {
              if (value) setVisibility(value);
            }}
          >
            <div className="flex items-center gap-2">
              <SelectLabel className="text-xs text-muted-ink">
                Visibility
              </SelectLabel>
              <SelectTrigger className="flex h-9 min-w-28 items-center justify-between gap-2 rounded-xl border border-stroke bg-surface px-3 text-xs text-ink focus-visible:outline-2 focus-visible:outline-brand">
                <SelectValue />
              </SelectTrigger>
            </div>
            <SelectContent className="z-50 min-w-32 rounded-xl border border-stroke bg-surface p-1 shadow-xl">
              {YOUTUBE_VISIBILITIES.map((value) => (
                <SelectItem
                  key={value}
                  value={value}
                  className="cursor-pointer rounded-lg px-3 py-2 text-xs text-ink data-highlighted:bg-panel data-selected:text-brand"
                >
                  {visibilityLabels[value]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            onClick={handlePublish}
            disabled={isPending || !hasCaption}
            size="sm"
            data-agent-confirm={`Publishes the approved video ${visibility === "public" ? "publicly" : `as ${visibility}`} to the creator's YouTube account`}
          >
            {isPending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Youtube className="h-4 w-4" />
            )}
            {isPending
              ? "Publishing…"
              : retry
                ? "Retry publishing"
                : "Publish to YouTube"}
          </Button>
        </div>
      ) : (
        <Button href="/settings" size="sm">
          Reconnect Google
        </Button>
      )}
      {error && (
        <span className="max-w-[16rem] text-right text-[0.65rem] text-danger">
          {error}
        </span>
      )}
      {!hasGoogleAccess && (
        <span className="max-w-[16rem] text-right text-xs text-muted-ink">
          Reconnect to publish this cut.
        </span>
      )}
      {!hasCaption && (
        <span className="max-w-[16rem] text-right text-xs text-muted-ink">
          Save a caption to publish
        </span>
      )}
    </div>
  );
}
