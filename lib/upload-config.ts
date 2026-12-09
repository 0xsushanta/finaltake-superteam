/**
 * Shared upload constraints. This module is intentionally free of server-only
 * imports so the same rules can be used by API routes and client components.
 *
 * Uploads use one presigned PUT request, so the hard ceiling is S3's 5 GiB
 * single-PUT limit. Keep the application limit at or below that.
 */
export const MAX_VIDEO_SIZE_BYTES = 5 * 1024 * 1024 * 1024; // 5 GiB
export const MAX_THUMBNAIL_SIZE_BYTES = 10 * 1024 * 1024; // 10 MiB

export const VIDEO_MIME_EXTENSIONS = {
  "video/mp4": ["mp4"],
  "video/quicktime": ["mov"],
  "video/webm": ["webm"],
  "video/x-matroska": ["mkv"],
} as const satisfies Record<string, readonly string[]>;

export const THUMBNAIL_MIME_EXTENSIONS = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
} as const satisfies Record<string, readonly string[]>;

export const VIDEO_ACCEPT = Object.keys(VIDEO_MIME_EXTENSIONS).join(",");
export const THUMBNAIL_ACCEPT = Object.keys(THUMBNAIL_MIME_EXTENSIONS).join(",");

export type ValidationResult =
  | { ok: true; extension: string }
  | { ok: false; status: 400 | 413 | 415; error: string };

function getFileExtension(fileName: string): string | null {
  const trimmed = fileName.trim();
  const dot = trimmed.lastIndexOf(".");
  if (dot <= 0 || dot === trimmed.length - 1) return null;
  return trimmed.slice(dot + 1).toLowerCase();
}

function hasUnsafeFileNameCharacters(fileName: string): boolean {
  // Control characters and path separators make storage keys ambiguous. The
  // generated object key never uses the original name, but reject nonsense
  // early so the stored display name stays safe.
  return /[\u0000-\u001f\u007f/\\]/.test(fileName);
}

function validateFile(
  fileName: string,
  mimeType: string,
  fileSize: number,
  maxSize: number,
  allowed: Record<string, readonly string[]>,
  label: string,
): ValidationResult {
  if (!fileName.trim() || fileName.length > 500 || hasUnsafeFileNameCharacters(fileName)) {
    return { ok: false, status: 400, error: "Invalid file name" };
  }

  if (!Number.isSafeInteger(fileSize) || fileSize <= 0) {
    return { ok: false, status: 400, error: "Invalid file size" };
  }

  if (fileSize > maxSize) {
    return {
      ok: false,
      status: 413,
      error: `${label} exceeds the maximum size of ${formatFileSize(maxSize)}`,
    };
  }

  const allowedExtensions = allowed[mimeType];
  if (!allowedExtensions) {
    return {
      ok: false,
      status: 415,
      error: `Unsupported ${label.toLowerCase()} type. Allowed: ${Object.keys(allowed).join(", ")}`,
    };
  }

  const extension = getFileExtension(fileName);
  if (!extension || !allowedExtensions.includes(extension)) {
    return {
      ok: false,
      status: 400,
      error: `File extension does not match the supplied ${label.toLowerCase()} type`,
    };
  }

  return { ok: true, extension };
}

export function validateVideoUpload(
  fileName: string,
  mimeType: string,
  fileSize: number,
): ValidationResult {
  return validateFile(
    fileName,
    mimeType,
    fileSize,
    MAX_VIDEO_SIZE_BYTES,
    VIDEO_MIME_EXTENSIONS,
    "Video",
  );
}

export function validateThumbnailUpload(
  fileName: string,
  mimeType: string,
  fileSize: number,
): ValidationResult {
  return validateFile(
    fileName,
    mimeType,
    fileSize,
    MAX_THUMBNAIL_SIZE_BYTES,
    THUMBNAIL_MIME_EXTENSIONS,
    "Thumbnail",
  );
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "Unknown size";
  if (bytes < 1024) return `${bytes} B`;
  const units = ["KB", "MB", "GB", "TB"];
  let value = bytes / 1024;
  let unitIndex = 0;
  while (value >= 1024 && unitIndex < units.length - 1) {
    value /= 1024;
    unitIndex += 1;
  }
  return `${value.toFixed(value >= 10 ? 1 : 2)} ${units[unitIndex]}`;
}
