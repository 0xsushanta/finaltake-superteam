import type { VideoType } from "@/lib/database";

/**
 * Server-generated object key conventions:
 *
 *   videos/{projectId}/{videoType}/{uuid}.{ext}
 *   thumbnails/{projectId}/{uuid}.{ext}
 *
 * Keys are always generated on the server. These helpers also let the confirm
 * routes reject keys that do not belong to the expected project/operation.
 */
export const VIDEO_BUCKET = "assets";
export const THUMBNAIL_BUCKET = "assets";

const UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function buildVideoObjectKey(
  projectId: string,
  type: VideoType,
  extension: string,
  objectId: string,
): string {
  return `videos/${projectId}/${type.toLowerCase()}/${objectId}.${extension}`;
}

export function buildThumbnailObjectKey(
  projectId: string,
  extension: string,
  objectId: string,
): string {
  return `thumbnails/${projectId}/${objectId}.${extension}`;
}

export function isVideoObjectKeyForProject(
  objectKey: string,
  projectId: string,
  type: VideoType,
): boolean {
  const pattern = new RegExp(
    `^videos/${escapeRegExp(projectId)}/${type.toLowerCase()}/${UUID_PATTERN}\\.[a-z0-9]{1,10}$`,
  );
  return pattern.test(objectKey);
}

export function isThumbnailObjectKeyForProject(
  objectKey: string,
  projectId: string,
): boolean {
  const pattern = new RegExp(
    `^thumbnails/${escapeRegExp(projectId)}/${UUID_PATTERN}\\.[a-z0-9]{1,10}$`,
  );
  return pattern.test(objectKey);
}
