import type { ProjectStatus } from "@/lib/database";

export const YOUTUBE_VISIBILITIES = ["public", "unlisted", "private"] as const;
export type YouTubeVisibility = (typeof YOUTUBE_VISIBILITIES)[number];

export const PUBLISHING_DETAILS_EDITABLE_STATUSES: ProjectStatus[] = [
  "DRAFT",
  "IN_PROGRESS",
  "IN_REVIEW",
  "REVISION_REQUESTED",
  "APPROVED",
];

export function canEditPublishingDetails(status: ProjectStatus): boolean {
  return PUBLISHING_DETAILS_EDITABLE_STATUSES.includes(status);
}

export function validatePublishCaption(value: string): string | null {
  const caption = value.trim();
  if (!caption) return "Enter a caption before saving";
  if (Array.from(caption).length > 100)
    return "Caption must be 100 characters or fewer";
  if (/[<>]/.test(caption)) return "Caption cannot contain < or >";
  return null;
}

export function validatePublishDescription(value: string): string | null {
  if (new TextEncoder().encode(value).length > 5000)
    return "Description must be 5,000 bytes or fewer";
  if (/[<>]/.test(value)) return "Description cannot contain < or >";
  return null;
}
