import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { publishToYouTube } from "@/lib/youtube";
import { getDownloadUrl, THUMBNAIL_BUCKET, VIDEO_BUCKET } from "@/lib/storage";
import { Readable } from "stream";
import { lockProject } from "@/lib/project-lock";
import { validatePublishCaption } from "@/lib/publishing-details";
import { YOUTUBE_VISIBILITIES } from "@/lib/publishing-details";
import { z } from "zod";

const publishSchema = z.object({ visibility: z.enum(YOUTUBE_VISIBILITIES) });

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  if (session.user.role !== "YOUTUBER") {
    return NextResponse.json(
      { error: "Only creators can publish" },
      { status: 403 },
    );
  }

  const parsed = publishSchema.safeParse(
    await request.json().catch(() => null),
  );
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Choose a YouTube visibility" },
      { status: 400 },
    );
  }

  const { id } = await params;

  const project = await prisma.project.findUnique({
    where: { id },
  });

  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (project.ownerId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (project.status !== "APPROVED" && project.status !== "FAILED") {
    return NextResponse.json(
      { error: "Project must be approved before publishing" },
      { status: 400 },
    );
  }

  const googleAccount = await prisma.account.findFirst({
    where: { userId: session.user.id, providerId: "google" },
    select: { refreshToken: true },
  });
  if (!googleAccount?.refreshToken) {
    return NextResponse.json(
      { error: "Reconnect Google in Settings before publishing to YouTube" },
      { status: 409 },
    );
  }

  const publishing = await prisma.$transaction(async (tx) => {
    const locked = await lockProject(tx, id);
    if (locked?.status !== "APPROVED" && locked?.status !== "FAILED")
      return null;
    const details = await tx.project.findUnique({
      where: { id },
      select: { publishCaption: true, publishDescription: true },
    });
    if (validatePublishCaption(details?.publishCaption ?? ""))
      return { missingCaption: true as const };
    const review = await tx.review.findFirst({
      where: { projectId: id },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      select: { approved: true, videoId: true },
    });
    if (!review?.approved) return null;
    const video = await tx.video.findFirst({
      where: { id: review.videoId, projectId: id, type: "EDITED" },
    });
    if (!video) return null;
    await tx.project.update({ where: { id }, data: { status: "PUBLISHING" } });
    return {
      missingCaption: false as const,
      video,
      caption: details!.publishCaption!.trim(),
      description: details!.publishDescription,
    };
  });
  if (publishing?.missingCaption)
    return NextResponse.json(
      { error: "Save a caption before publishing" },
      { status: 400 },
    );
  if (!publishing)
    return NextResponse.json(
      { error: "Approved video is unavailable" },
      { status: 409 },
    );
  const editedVideo = publishing.video;

  try {
    const downloadData = await getDownloadUrl(
      editedVideo.bucketName,
      editedVideo.objectKey,
    );
    const videoResponse = await fetch(downloadData.url);
    if (!videoResponse.body) throw new Error("Empty video response");
    const videoStream = Readable.fromWeb(
      videoResponse.body as unknown as import("stream/web").ReadableStream,
    );

    let thumbnailStream: Readable | undefined;
    if (editedVideo.thumbnailKey) {
      const thumbnailBucket =
        editedVideo.bucketName === VIDEO_BUCKET
          ? THUMBNAIL_BUCKET
          : "thumbnails";
      const thumbData = await getDownloadUrl(
        thumbnailBucket,
        editedVideo.thumbnailKey,
      );
      const thumbResponse = await fetch(thumbData.url);
      if (thumbResponse.body) {
        thumbnailStream = Readable.fromWeb(
          thumbResponse.body as unknown as import("stream/web").ReadableStream,
        );
      }
    }

    const result = await publishToYouTube(
      session.user.id,
      {
        title: publishing.caption,
        description: publishing.description,
        visibility: parsed.data.visibility,
      },
      videoStream,
      thumbnailStream,
    );

    await prisma.project.update({
      where: { id },
      data: {
        status: "PUBLISHED",
        youtubeVideoId: result.videoId,
        youtubeUrl: result.url,
        publishedAt: new Date(),
      },
    });

    return NextResponse.json(result);
  } catch (err) {
    await prisma.project.update({
      where: { id },
      data: { status: "FAILED" },
    });

    return NextResponse.json(
      {
        error: "Publishing failed",
        details: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 500 },
    );
  }
}
