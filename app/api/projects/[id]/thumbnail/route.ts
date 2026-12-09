import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { apiError } from "@/lib/api-response";
import { lockProject } from "@/lib/project-lock";
import {
  getDownloadUrl,
  deleteObjectQuietly,
  THUMBNAIL_BUCKET,
} from "@/lib/storage";
import { canEditPublishingDetails } from "@/lib/publishing-details";

async function findThumbnail(
  projectId: string,
  videoId: string,
  userId: string,
) {
  return prisma.video.findFirst({
    where: {
      id: videoId,
      projectId,
      type: "EDITED",
      project: { OR: [{ ownerId: userId }, { editorId: userId }] },
    },
    select: { id: true, thumbnailKey: true },
  });
}

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  const { id } = await params;
  const videoId = new URL(request.url).searchParams.get("videoId");
  if (!videoId) return apiError(400, "Video is required");
  const video = await findThumbnail(id, videoId, session.user.id);
  if (!video?.thumbnailKey) return apiError(404, "Thumbnail not found");
  try {
    const link = await getDownloadUrl(THUMBNAIL_BUCKET, video.thumbnailKey);
    return NextResponse.json(
      { url: link.url },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return apiError(502, "Thumbnail preview is unavailable");
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  const { id } = await params;
  const videoId = new URL(request.url).searchParams.get("videoId");
  if (!videoId) return apiError(400, "Video is required");

  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockProject(tx, id);
    if (!locked) return { kind: "missing" as const };
    const video = await tx.video.findFirst({
      where: {
        id: videoId,
        projectId: id,
        type: "EDITED",
        project: {
          OR: [{ ownerId: session.user.id }, { editorId: session.user.id }],
        },
      },
      select: { thumbnailKey: true },
    });
    if (!video) return { kind: "missing" as const };
    if (!canEditPublishingDetails(locked.status))
      return { kind: "closed" as const };
    await tx.video.update({
      where: { id: videoId },
      data: { thumbnailKey: null },
    });
    return { kind: "removed" as const, key: video.thumbnailKey };
  });

  if (result.kind === "missing") return apiError(404, "Edited video not found");
  if (result.kind === "closed")
    return apiError(409, "Thumbnail cannot change after publishing starts");
  if (result.key) await deleteObjectQuietly(THUMBNAIL_BUCKET, result.key);
  return NextResponse.json({ removed: true });
}
