import type { VideoType } from "@/lib/database";

export type ProjectAccessShape = {
  ownerId: string;
  editorId: string | null;
  status: string;
};

export type AccessResult =
  | { allowed: true }
  | { allowed: false; status: 403 | 409; error: string };

const RAW_UPLOAD_STATUSES = new Set(["DRAFT", "IN_PROGRESS"]);
const EDITED_UPLOAD_STATUSES = new Set(["IN_PROGRESS", "REVISION_REQUESTED"]);

export function canConfirmVideoUpload(status: string, type: VideoType) {
  return type === "EDITED"
    ? EDITED_UPLOAD_STATUSES.has(status) || status === "IN_REVIEW"
    : RAW_UPLOAD_STATUSES.has(status);
}

/**
 * The client never chooses who it is or which project it may write to. This
 * pure function is the single source of truth used by the request/confirm
 * routes (and the upload page) for video write access.
 */
export function getVideoUploadAccess(
  project: ProjectAccessShape,
  userId: string,
  userRole: string,
  type: VideoType,
): AccessResult {
  if (type === "RAW") {
    if (userRole !== "YOUTUBER" || project.ownerId !== userId) {
      return {
        allowed: false,
        status: 403,
        error: "Only the project owner can upload raw footage",
      };
    }
    if (!RAW_UPLOAD_STATUSES.has(project.status)) {
      return {
        allowed: false,
        status: 409,
        error: "Raw footage can only be uploaded before the project is reviewed",
      };
    }
    return { allowed: true };
  }

  if (userRole !== "EDITOR" || project.editorId !== userId) {
    return {
      allowed: false,
      status: 403,
      error: "Only the assigned editor can upload edited videos",
    };
  }
  if (!EDITED_UPLOAD_STATUSES.has(project.status)) {
    return {
      allowed: false,
      status: 409,
      error: "Edited videos can only be uploaded while the project is in progress or needs a revision",
    };
  }
  return { allowed: true };
}

/**
 * Editors may download raw footage from projects assigned to them. The owner
 * may download anything that belongs to their own project.
 */
export function canDownloadVideo(
  project: Pick<ProjectAccessShape, "ownerId" | "editorId">,
  userId: string,
  videoType: VideoType,
): boolean {
  if (project.ownerId === userId) return true;
  return project.editorId === userId && videoType === "RAW";
}

/**
 * Thumbnails are attached to an EDITED video by the assigned editor or the
 * project owner until publishing starts.
 */
export function getThumbnailUploadAccess(
  project: ProjectAccessShape,
  userId: string,
  userRole: string,
): AccessResult {
  const isOwner = userRole === "YOUTUBER" && project.ownerId === userId;
  const isEditor = userRole === "EDITOR" && project.editorId === userId;

  if (!isOwner && !isEditor) {
    return {
      allowed: false,
      status: 403,
      error: "Only the project owner or assigned editor can upload thumbnails for this project",
    };
  }
  if (!["IN_PROGRESS", "IN_REVIEW", "REVISION_REQUESTED", "APPROVED"].includes(project.status)) {
    return { allowed: false, status: 409, error: "Thumbnails cannot change after publishing starts" };
  }
  return { allowed: true };
}
