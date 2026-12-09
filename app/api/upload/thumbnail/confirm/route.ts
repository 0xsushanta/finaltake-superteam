import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { apiError, readJsonBody, serializeVideo } from "@/lib/api-response";
import { deleteObjectQuietly, getObjectMetadata } from "@/lib/storage";
import { isThumbnailObjectKeyForProject, THUMBNAIL_BUCKET } from "@/lib/object-keys";
import { MAX_THUMBNAIL_SIZE_BYTES } from "@/lib/upload-config";
import { verifyUploadedObject } from "@/lib/upload-verify";
import { getThumbnailUploadAccess } from "@/lib/upload-access";
import { invalidateProjectCache } from "@/lib/cache";
import { lockProject } from "@/lib/project-lock";

const confirmSchema = z.object({
  projectId: z.string().uuid(),
  videoId: z.string().uuid(),
  uploadSessionId: z.string().uuid(),
  objectKey: z.string().min(1).max(1000),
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
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "Invalid thumbnail confirmation request", parsed.error.flatten());
  }

  const { projectId, videoId, uploadSessionId, objectKey, fileName, fileSize, mimeType } =
    parsed.data;

  try {
    const uploadSession = await prisma.uploadSession.findUnique({
      where: { id: uploadSessionId },
      select: {
        id: true,
        kind: true,
        status: true,
        projectId: true,
        userId: true,
        bucketName: true,
        objectKey: true,
        fileName: true,
        fileSize: true,
        mimeType: true,
        targetVideoId: true,
        expiresAt: true,
      },
    });

    if (
      !uploadSession ||
      uploadSession.kind !== "THUMBNAIL" ||
      uploadSession.userId !== session.user.id ||
      uploadSession.projectId !== projectId ||
      uploadSession.targetVideoId !== videoId ||
      uploadSession.objectKey !== objectKey
    ) {
      return apiError(404, "Thumbnail upload session not found");
    }

    if (
      uploadSession.fileName !== fileName ||
      uploadSession.fileSize !== BigInt(fileSize) ||
      uploadSession.mimeType !== mimeType
    ) {
      return apiError(400, "Confirmation does not match the authorized thumbnail upload");
    }

    if (
      uploadSession.bucketName !== THUMBNAIL_BUCKET ||
      !isThumbnailObjectKeyForProject(objectKey, projectId)
    ) {
      return apiError(400, "Invalid object key for this thumbnail");
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, ownerId: true, editorId: true, status: true },
    });
    if (!project) return apiError(404, "Project not found");
    const access = getThumbnailUploadAccess(project, session.user.id, session.user.role);
    if (!access.allowed && access.status === 403) return apiError(access.status, access.error);

    const video = await prisma.video.findFirst({
      where: { id: videoId, projectId, type: "EDITED" },
    });
    if (!video) return apiError(404, "Edited video not found for this project");

    if (video.thumbnailKey === objectKey) {
      await prisma.uploadSession.update({
        where: { id: uploadSession.id },
        data: { status: "CONFIRMED", completedAt: new Date() },
      });
      return NextResponse.json(serializeVideo(video), { status: 200 });
    }

    if (!access.allowed) return apiError(access.status, access.error);

    if (uploadSession.status !== "PENDING") {
      return apiError(409, "Thumbnail upload session is no longer active");
    }

    if (uploadSession.expiresAt.getTime() < Date.now()) {
      return apiError(410, "Thumbnail upload session expired. Start a new upload.");
    }

    let metadata;
    try {
      metadata = await getObjectMetadata(THUMBNAIL_BUCKET, objectKey);
    } catch {
      return apiError(502, "Object storage is unavailable. Please try again.");
    }

    const verification = verifyUploadedObject(
      metadata,
      Number(uploadSession.fileSize),
      MAX_THUMBNAIL_SIZE_BYTES,
    );
    if (!verification.ok) {
      if (metadata) {
        await deleteObjectQuietly(THUMBNAIL_BUCKET, objectKey);
      }
      return apiError(verification.status, verification.error);
    }

    try {
      const updated = await prisma.$transaction(async (tx) => {
        const locked = await lockProject(tx, projectId);
        if (!locked || !getThumbnailUploadAccess({ ...project, status: locked.status }, session.user.id, session.user.role).allowed) {
          throw new Error("Thumbnail window closed");
        }
        const result = await tx.video.update({
          where: { id: video.id },
          data: { thumbnailKey: objectKey },
        });
        await tx.uploadSession.update({
          where: { id: uploadSession.id },
          data: { status: "CONFIRMED", completedAt: new Date() },
        });
        return result;
      });

      await invalidateProjectCache(projectId);
      return NextResponse.json(serializeVideo(updated), { status: 200 });
    } catch (error) {
      if (error instanceof Error && error.message === "Thumbnail window closed")
        return apiError(409, "Thumbnails cannot change after publishing starts");
      return apiError(500, "Failed to save thumbnail metadata");
    }
  } catch {
    return apiError(500, "Failed to confirm thumbnail upload");
  }
}
