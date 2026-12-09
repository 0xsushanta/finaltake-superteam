export type ObjectMetadata = {
  key: string;
  size: number;
  etag?: string;
  lastModified?: string;
};

export type ObjectVerification =
  | { ok: true }
  | { ok: false; status: 409 | 413; error: string };

/**
 * The confirm routes use S3 HEAD metadata to prove the object exists before
 * writing a Video row and to compare its size with the authorized upload.
 */
export function verifyUploadedObject(
  metadata: ObjectMetadata | null,
  expectedSize: number,
  maxSize: number,
): ObjectVerification {
  if (!metadata) {
    return {
      ok: false,
      status: 409,
      error: "Uploaded object was not found in storage",
    };
  }

  if (!Number.isSafeInteger(metadata.size) || metadata.size <= 0) {
    return {
      ok: false,
      status: 409,
      error: "Uploaded object is empty or has invalid metadata",
    };
  }

  if (metadata.size > maxSize) {
    return {
      ok: false,
      status: 413,
      error: "Uploaded object exceeds the maximum allowed size",
    };
  }

  if (metadata.size !== expectedSize) {
    return {
      ok: false,
      status: 409,
      error: "Uploaded object size does not match the authorized file size",
    };
  }

  return { ok: true };
}
