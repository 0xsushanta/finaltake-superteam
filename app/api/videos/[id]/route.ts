import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { apiError } from "@/lib/api-response";
import { lockProject } from "@/lib/project-lock";
import { canDeleteVideo } from "@/lib/video-delete-access";
import { deleteObjectQuietly, THUMBNAIL_BUCKET } from "@/lib/storage";
import { invalidateProjectCache } from "@/lib/cache";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const { id } = await params;
  const result = await prisma.$transaction(async (tx) => {
    const target = await tx.video.findUnique({
      where: { id },
      select: { projectId: true },
    });
    if (!target) return { kind: "missing" as const };

    const locked = await lockProject(tx, target.projectId);
    if (!locked) return { kind: "missing" as const };
    const video = await tx.video.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        uploadedById: true,
        projectId: true,
        bucketName: true,
        objectKey: true,
        thumbnailKey: true,
        project: { select: { ownerId: true, editorId: true, status: true } },
      },
    });
    if (!video) return { kind: "missing" as const };
    const project = { ...video.project, status: locked.status };
    if (!canDeleteVideo(project, video, session.user.id)) {
      return { kind: "denied" as const, status: locked.status };
    }

    if (video.type === "EDITED") {
      const latestCut = await tx.video.findFirst({
        where: { projectId: video.projectId, type: "EDITED" },
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        select: { id: true },
      });
      const approvedReview =
        locked.status === "APPROVED"
          ? await tx.review.findFirst({
              where: { projectId: video.projectId, approved: true },
              orderBy: [{ createdAt: "desc" }, { id: "desc" }],
              select: { videoId: true },
            })
          : null;

      await tx.review.deleteMany({
        where: { projectId: video.projectId, videoId: id },
      });
      if (
        (locked.status === "IN_REVIEW" && latestCut?.id === id) ||
        (locked.status === "APPROVED" && approvedReview?.videoId === id)
      ) {
        await tx.project.update({
          where: { id: video.projectId },
          data: { status: "IN_PROGRESS" },
        });
      }
    }

    await tx.video.delete({ where: { id } });
    return { kind: "deleted" as const, video };
  });

  if (result.kind === "missing") return apiError(404, "Video not found");
  if (result.kind === "denied") {
    return apiError(
      ["PUBLISHING", "PUBLISHED", "FAILED"].includes(result.status) ? 409 : 403,
      ["PUBLISHING", "PUBLISHED", "FAILED"].includes(result.status)
        ? "Videos cannot be deleted after publishing starts"
        : "You cannot delete this video",
    );
  }

  await Promise.all([
    deleteObjectQuietly(result.video.bucketName, result.video.objectKey),
    result.video.thumbnailKey
      ? deleteObjectQuietly(THUMBNAIL_BUCKET, result.video.thumbnailKey)
      : Promise.resolve(true),
    invalidateProjectCache(result.video.projectId),
  ]);
  return NextResponse.json({ deleted: true });
}
