import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import {
  buildThumbnailObjectKey,
  buildVideoObjectKey,
  THUMBNAIL_BUCKET,
  VIDEO_BUCKET,
} from "@/lib/object-keys";
import type { ObjectMetadata } from "@/lib/upload-verify";

type PresignedUrl = {
  url: string;
  method: "PUT" | "GET";
  headers: Record<string, string>;
  expiresAt: string;
};

const PRESIGN_UPLOAD_TTL_SECONDS = 15 * 60;
const PRESIGN_DOWNLOAD_TTL_SECONDS = 5 * 60;

let s3Client: S3Client | undefined;

function getS3Client(): S3Client {
  if (s3Client) return s3Client;

  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const accessKeyId = process.env.AWS_ACCESS_KEY_ID;
  const secretAccessKey = process.env.AWS_SECRET_ACCESS_KEY;
  const region = process.env.AWS_REGION;

  if (!endpoint || !accessKeyId || !secretAccessKey || !region) {
    throw new Error(
      "Object storage is not configured. Set AWS_ENDPOINT_URL_S3, AWS_ACCESS_KEY_ID, AWS_SECRET_ACCESS_KEY and AWS_REGION.",
    );
  }

  const endpointUrl = new URL(endpoint);
  if (endpointUrl.protocol !== "https:") {
    throw new Error("Object storage endpoint must use HTTPS.");
  }

  s3Client = new S3Client({
    endpoint: endpointUrl.href,
    region,
    forcePathStyle: true,
    credentials: { accessKeyId, secretAccessKey },
  });
  return s3Client;
}

function logStorageFailure(operation: string, error: unknown) {
  const code =
    error && typeof error === "object" && "name" in error
      ? String((error as { name?: unknown }).name)
      : "unknown";
  console.error(`[storage] ${operation} failed (${code})`);
}

export async function createPresignedUploadUrl(
  bucketName: string,
  objectKey: string,
  contentType: string,
  expiresInSeconds: number = PRESIGN_UPLOAD_TTL_SECONDS,
): Promise<PresignedUrl> {
  try {
    const url = await getSignedUrl(
      getS3Client(),
      new PutObjectCommand({
        Bucket: bucketName,
        Key: objectKey,
        ContentType: contentType,
      }),
      { expiresIn: expiresInSeconds },
    );

    return {
      url,
      method: "PUT",
      headers: { "Content-Type": contentType },
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  } catch (error) {
    logStorageFailure("presign upload", error);
    throw new Error("Failed to create upload URL");
  }
}

export function createVideoUploadUrl(
  objectKey: string,
  contentType: string,
): Promise<PresignedUrl> {
  return createPresignedUploadUrl(VIDEO_BUCKET, objectKey, contentType);
}

export function createThumbnailUploadUrl(
  objectKey: string,
  contentType: string,
): Promise<PresignedUrl> {
  return createPresignedUploadUrl(THUMBNAIL_BUCKET, objectKey, contentType);
}

export async function getDownloadUrl(
  bucketName: string,
  objectKey: string,
  expiresInSeconds: number = PRESIGN_DOWNLOAD_TTL_SECONDS,
): Promise<PresignedUrl> {
  try {
    const url = await getSignedUrl(
      getS3Client(),
      new GetObjectCommand({ Bucket: bucketName, Key: objectKey }),
      { expiresIn: expiresInSeconds },
    );

    return {
      url,
      method: "GET",
      headers: {},
      expiresAt: new Date(Date.now() + expiresInSeconds * 1000).toISOString(),
    };
  } catch (error) {
    logStorageFailure("presign download", error);
    throw new Error("Failed to create download URL");
  }
}

export async function getObjectMetadata(
  bucketName: string,
  objectKey: string,
): Promise<ObjectMetadata | null> {
  try {
    const response = await getS3Client().send(
      new HeadObjectCommand({ Bucket: bucketName, Key: objectKey }),
    );
    return {
      key: objectKey,
      size: response.ContentLength ?? 0,
      etag: response.ETag,
      lastModified: response.LastModified?.toISOString(),
    };
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      (("name" in error &&
        (error.name === "NotFound" || error.name === "NoSuchKey")) ||
        ("$metadata" in error &&
          (error.$metadata as { httpStatusCode?: number } | undefined)?.httpStatusCode === 404))
    ) {
      return null;
    }
    logStorageFailure("object metadata", error);
    throw new Error("Failed to read object metadata");
  }
}

export async function deleteObject(bucketName: string, objectKey: string): Promise<void> {
  try {
    await getS3Client().send(
      new DeleteObjectCommand({ Bucket: bucketName, Key: objectKey }),
    );
  } catch (error) {
    logStorageFailure("delete object", error);
    throw new Error("Failed to delete object");
  }
}

export async function deleteObjectQuietly(bucketName: string, objectKey: string): Promise<boolean> {
  try {
    await deleteObject(bucketName, objectKey);
    return true;
  } catch {
    return false;
  }
}

export function createVideoStorageKey(projectId: string, type: "RAW" | "EDITED", extension: string) {
  return buildVideoObjectKey(projectId, type, extension, crypto.randomUUID());
}

export function createThumbnailStorageKey(projectId: string, extension: string) {
  return buildThumbnailObjectKey(projectId, extension, crypto.randomUUID());
}

export { PRESIGN_DOWNLOAD_TTL_SECONDS, PRESIGN_UPLOAD_TTL_SECONDS, THUMBNAIL_BUCKET, VIDEO_BUCKET };
