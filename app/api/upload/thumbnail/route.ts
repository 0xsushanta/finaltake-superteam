import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { apiError, readJsonBody } from "@/lib/api-response";
import {
  createThumbnailStorageKey,
  createThumbnailUploadUrl,
  THUMBNAIL_BUCKET,
} from "@/lib/storage";
import { MAX_THUMBNAIL_SIZE_BYTES, validateThumbnailUpload } from "@/lib/upload-config";
import { getThumbnailUploadAccess } from "@/lib/upload-access";

const SESSION_TTL_MS = 24 * 60 * 60 * 1000;

const thumbnailSchema = z.object({
  projectId: z.string().uuid(),
  videoId: z.string().uuid(),
  fileName: z.string().min(1).max(500),
  fileSize: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  mimeType: z.string().min(1).max(100),
});

export async function POST(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const rl = await rateLimit(`${session.user.id}:${getClientIp(request)}`, "upload");
  if (!rl.success) return rateLimitResponse(rl);

  const body = await readJsonBody(request);
  const parsed = thumbnailSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "Invalid thumbnail request", parsed.error.flatten());
  }

  const { projectId, videoId, fileName, fileSize, mimeType } = parsed.data;

  const validation = validateThumbnailUpload(fileName, mimeType, fileSize);
  if (!validation.ok) {
    return apiError(validation.status, validation.error);
  }

  try {
    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, ownerId: true, editorId: true, status: true },
    });
    if (!project) return apiError(404, "Project not found");

    const access = getThumbnailUploadAccess(project, session.user.id, session.user.role);
    if (!access.allowed) return apiError(access.status, access.error);

    const video = await prisma.video.findFirst({
      where: { id: videoId, projectId, type: "EDITED" },
      select: { id: true },
    });
    if (!video) return apiError(404, "Edited video not found for this project");

    const objectKey = createThumbnailStorageKey(projectId, validation.extension);

    const uploadSession = await prisma.uploadSession.create({
      data: {
        kind: "THUMBNAIL",
        status: "PENDING",
        projectId,
        userId: session.user.id,
        bucketName: THUMBNAIL_BUCKET,
        objectKey,
        fileName,
        fileSize: BigInt(fileSize),
        mimeType,
        targetVideoId: videoId,
        expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      },
      select: { id: true, expiresAt: true },
    });

    try {
      const presigned = await createThumbnailUploadUrl(objectKey, mimeType);

      return NextResponse.json({
        uploadSessionId: uploadSession.id,
        objectKey,
        bucketName: THUMBNAIL_BUCKET,
        uploadUrl: presigned.url,
        method: presigned.method,
        headers: presigned.headers,
        uploadExpiresAt: presigned.expiresAt,
        sessionExpiresAt: uploadSession.expiresAt.toISOString(),
        maxFileSize: MAX_THUMBNAIL_SIZE_BYTES,
      });
    } catch {
      await prisma.uploadSession
        .update({ where: { id: uploadSession.id }, data: { status: "FAILED" } })
        .catch(() => undefined);
      return apiError(502, "Object storage is unavailable. Please try again.");
    }
  } catch {
    return apiError(500, "Unable to prepare thumbnail upload");
  }
}
