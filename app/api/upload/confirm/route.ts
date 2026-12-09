import { NextResponse } from "next/server";
import { Prisma, prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { apiError, readJsonBody, serializeVideo } from "@/lib/api-response";
import { deleteObjectQuietly, getObjectMetadata } from "@/lib/storage";
import { isVideoObjectKeyForProject, VIDEO_BUCKET } from "@/lib/object-keys";
import { MAX_VIDEO_SIZE_BYTES } from "@/lib/upload-config";
import { verifyUploadedObject } from "@/lib/upload-verify";
import { invalidateProjectCache } from "@/lib/cache";
import { lockProject } from "@/lib/project-lock";
import { canConfirmVideoUpload } from "@/lib/upload-access";

const confirmSchema = z.object({
  projectId: z.string().uuid(),
  uploadSessionId: z.string().uuid(),
  objectKey: z.string().min(1).max(1000),
  type: z.enum(["RAW", "EDITED"]),
  fileName: z.string().min(1).max(500),
  fileSize: z.number().int().positive().max(Number.MAX_SAFE_INTEGER),
  mimeType: z.string().min(1).max(100),
  duration: z.number().int().positive().max(60 * 60 * 24 * 7).optional(),
});

export async function POST(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const rl = await rateLimit(`${session.user.id}:${getClientIp(request)}`, "upload");
  if (!rl.success) return rateLimitResponse(rl);

  const body = await readJsonBody(request);
  const parsed = confirmSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "Invalid confirmation request", parsed.error.flatten());
  }

  const { projectId, uploadSessionId, objectKey, type, fileName, fileSize, mimeType, duration } =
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
        videoType: true,
        bucketName: true,
        objectKey: true,
        fileName: true,
        fileSize: true,
        mimeType: true,
        expiresAt: true,
        resultVideoId: true,
      },
    });

    // Do not reveal whether a session belongs to another user/project.
    if (
      !uploadSession ||
      uploadSession.kind !== "VIDEO" ||
      uploadSession.userId !== session.user.id ||
      uploadSession.projectId !== projectId ||
      uploadSession.objectKey !== objectKey ||
      uploadSession.videoType !== type
    ) {
      return apiError(404, "Upload session not found");
    }

    if (
      uploadSession.fileName !== fileName ||
      uploadSession.fileSize !== BigInt(fileSize) ||
      uploadSession.mimeType !== mimeType
    ) {
      return apiError(400, "Confirmation does not match the authorized upload");
    }

    if (
      uploadSession.bucketName !== VIDEO_BUCKET ||
      !isVideoObjectKeyForProject(objectKey, projectId, type)
    ) {
      return apiError(400, "Invalid object key for this upload");
    }

    const project = await prisma.project.findUnique({
      where: { id: projectId },
      select: { id: true, ownerId: true, editorId: true, status: true },
    });
    if (!project) return apiError(404, "Project not found");

    // Re-authorize on confirmation. Workflow-status transitions are checked on
    // request; here we only need the actor to still be the same owner/editor so
    // a retried confirmation remains idempotent after IN_REVIEW is reached.
    if (
      type === "RAW" &&
      (session.user.role !== "YOUTUBER" || project.ownerId !== session.user.id)
    ) {
      return apiError(403, "Only the project owner can upload raw footage");
    }
    if (
      type === "EDITED" &&
      (session.user.role !== "EDITOR" || project.editorId !== session.user.id)
    ) {
      return apiError(403, "Only the assigned editor can upload edited videos");
    }

    const existingVideo = await prisma.video.findUnique({ where: { objectKey } });
    if (existingVideo) {
      await prisma.uploadSession.update({
        where: { id: uploadSession.id },
        data: {
          status: "CONFIRMED",
          resultVideoId: existingVideo.id,
          completedAt: new Date(),
        },
      });
      if (type === "RAW") {
        await prisma.project.updateMany({
          where: { id: projectId, status: "DRAFT" },
          data: { status: "IN_PROGRESS" },
        });
      } else {
        await prisma.project.updateMany({
          where: { id: projectId, status: { in: ["IN_PROGRESS", "REVISION_REQUESTED"] } },
          data: { status: "IN_REVIEW" },
        });
      }
      await invalidateProjectCache(projectId);
      return NextResponse.json(serializeVideo(existingVideo), { status: 200 });
    }

    if (uploadSession.status === "CONFIRMED") {
      if (uploadSession.resultVideoId) {
        const video = await prisma.video.findUnique({
          where: { id: uploadSession.resultVideoId },
        });
        if (video) {
          return NextResponse.json(serializeVideo(video), { status: 200 });
        }
      }
      return apiError(409, "Upload was already confirmed but the video record is missing");
    }

    if (uploadSession.status !== "PENDING") {
      return apiError(409, "Upload session is no longer active");
    }

    if (uploadSession.expiresAt.getTime() < Date.now()) {
      return apiError(410, "Upload session expired. Start a new upload.");
    }

    let metadata;
    try {
      metadata = await getObjectMetadata(VIDEO_BUCKET, objectKey);
    } catch {
      return apiError(502, "Object storage is unavailable. Please try again.");
    }

    const verification = verifyUploadedObject(
      metadata,
      Number(uploadSession.fileSize),
      MAX_VIDEO_SIZE_BYTES,
    );
    if (!verification.ok) {
      if (metadata) {
        // The object exists but cannot be trusted (wrong size, empty, etc.).
        // Do not leave it behind as an orphan.
        await deleteObjectQuietly(VIDEO_BUCKET, objectKey);
      }
      return apiError(verification.status, verification.error);
    }

    try {
      const video = await prisma.$transaction(async (tx) => {
        const locked = await lockProject(tx, projectId);
        if (!locked || !canConfirmVideoUpload(locked.status, type)) {
          throw new Error("Upload window closed");
        }
        const created = await tx.video.create({
          data: {
            type,
            fileName: uploadSession.fileName,
            fileSize: uploadSession.fileSize,
            mimeType: uploadSession.mimeType,
            duration,
            objectKey,
            bucketName: VIDEO_BUCKET,
            projectId,
            uploadedById: session.user.id,
          },
        });

        await tx.uploadSession.update({
          where: { id: uploadSession.id },
          data: {
            status: "CONFIRMED",
            resultVideoId: created.id,
            completedAt: new Date(),
          },
        });

        if (type === "RAW") {
          await tx.project.updateMany({
            where: { id: projectId, status: "DRAFT" },
            data: { status: "IN_PROGRESS" },
          });
        } else {
          await tx.project.updateMany({
            where: {
              id: projectId,
              status: { in: ["IN_PROGRESS", "REVISION_REQUESTED"] },
            },
            data: { status: "IN_REVIEW" },
          });
        }

        return created;
      });

      await invalidateProjectCache(projectId);

      return NextResponse.json(serializeVideo(video), { status: 201 });
    } catch (err) {
      if (err instanceof Error && err.message === "Upload window closed")
        return apiError(409, "Project is no longer accepting this upload");
      // A concurrent duplicate confirmation may win the unique objectKey race.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002"
      ) {
        const video = await prisma.video.findUnique({ where: { objectKey } });
        if (video) {
          await prisma.uploadSession.update({
            where: { id: uploadSession.id },
            data: {
              status: "CONFIRMED",
              resultVideoId: video.id,
              completedAt: new Date(),
            },
          });
          return NextResponse.json(serializeVideo(video), { status: 200 });
        }
      }
      return apiError(500, "Failed to save video metadata");
    }
  } catch {
    return apiError(500, "Failed to confirm upload");
  }
}
