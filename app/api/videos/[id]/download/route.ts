import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { apiError } from "@/lib/api-response";
import { getDownloadUrl } from "@/lib/storage";
import { canDownloadVideo } from "@/lib/upload-access";

/**
 * Issues a short-lived presigned download URL for a video the caller is allowed
 * to access. Storage credentials never leave the server; only the URL is
 * returned, and it expires in a few minutes.
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const rl = await rateLimit(getClientIp(request), "general");
  if (!rl.success) return rateLimitResponse(rl);

  const { id } = await params;

  try {
    const video = await prisma.video.findUnique({
      where: { id },
      select: {
        id: true,
        type: true,
        fileName: true,
        mimeType: true,
        bucketName: true,
        objectKey: true,
        projectId: true,
        project: { select: { ownerId: true, editorId: true } },
      },
    });

    if (!video) return apiError(404, "Video not found");

    // If the caller supplies a project context, the video must belong to it.
    const requestedProjectId = new URL(request.url).searchParams.get("projectId");
    if (requestedProjectId && requestedProjectId !== video.projectId) {
      return apiError(404, "Video not found in this project");
    }

    if (!canDownloadVideo(video.project, session.user.id, video.type)) {
      return apiError(403, "You do not have access to this video");
    }

    let presigned;
    try {
      presigned = await getDownloadUrl(video.bucketName, video.objectKey);
    } catch {
      return apiError(502, "Object storage is unavailable. Please try again.");
    }

    return NextResponse.json(
      {
        url: presigned.url,
        method: presigned.method,
        expiresAt: presigned.expiresAt,
        fileName: video.fileName,
        mimeType: video.mimeType,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return apiError(500, "Failed to create download link");
  }
}
