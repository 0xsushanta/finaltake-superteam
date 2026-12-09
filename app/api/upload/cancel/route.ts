import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { getClientIp, rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { apiError, readJsonBody } from "@/lib/api-response";
import { deleteObjectQuietly } from "@/lib/storage";

const cancelSchema = z.object({
  uploadSessionId: z.string().uuid(),
});

/**
 * Cancels an authorized upload. This is used when the browser aborts an
 * in-flight PUT or the user explicitly discards an upload. It only removes
 * objects that belong to the requesting user's own session, and it never
 * touches an upload that has already been confirmed.
 */
export async function POST(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const rl = await rateLimit(`${session.user.id}:${getClientIp(request)}`, "upload");
  if (!rl.success) return rateLimitResponse(rl);

  const body = await readJsonBody(request);
  const parsed = cancelSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(400, "Invalid cancellation request", parsed.error.flatten());
  }

  try {
    const uploadSession = await prisma.uploadSession.findUnique({
      where: { id: parsed.data.uploadSessionId },
      select: {
        id: true,
        userId: true,
        status: true,
        bucketName: true,
        objectKey: true,
      },
    });

    if (!uploadSession || uploadSession.userId !== session.user.id) {
      return apiError(404, "Upload session not found");
    }

    if (uploadSession.status === "CONFIRMED") {
      return apiError(409, "Upload has already been confirmed and cannot be cancelled");
    }

    await prisma.uploadSession.update({
      where: { id: uploadSession.id },
      data: { status: "CANCELLED", completedAt: new Date() },
    });

    // Best-effort cleanup of a partially or fully uploaded object.
    await deleteObjectQuietly(uploadSession.bucketName, uploadSession.objectKey);

    return NextResponse.json({ cancelled: true, uploadSessionId: uploadSession.id });
  } catch {
    return apiError(500, "Failed to cancel upload");
  }
}
