import type { ProjectStatus, VideoType } from "@/lib/database";

const DELETABLE_STATUSES = new Set<ProjectStatus>([
  "DRAFT",
  "IN_PROGRESS",
  "IN_REVIEW",
  "REVISION_REQUESTED",
  "APPROVED",
]);

export function canDeleteVideo(
  project: { ownerId: string; editorId: string | null; status: ProjectStatus },
  video: { type: VideoType; uploadedById: string },
  userId: string,
): boolean {
  if (!DELETABLE_STATUSES.has(project.status)) return false;
  if (video.type === "RAW") {
    return project.ownerId === userId && video.uploadedById === userId;
  }
  return (
    project.ownerId === userId ||
    (project.editorId === userId && video.uploadedById === userId)
  );
}
