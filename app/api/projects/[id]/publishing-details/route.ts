import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { apiError, readJsonBody } from "@/lib/api-response";
import { lockProject } from "@/lib/project-lock";
import {
  canEditPublishingDetails,
  validatePublishCaption,
  validatePublishDescription,
} from "@/lib/publishing-details";

const schema = z.object({
  caption: z.string(),
  description: z.string(),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const parsed = schema.safeParse(await readJsonBody(request));
  if (!parsed.success) return apiError(400, "Invalid publishing details");
  const captionError = validatePublishCaption(parsed.data.caption);
  if (captionError) return apiError(400, captionError);
  const descriptionError = validatePublishDescription(parsed.data.description);
  if (descriptionError) return apiError(400, descriptionError);

  const { id } = await params;
  const result = await prisma.$transaction(async (tx) => {
    const locked = await lockProject(tx, id);
    if (!locked) return { kind: "missing" as const };
    const project = await tx.project.findUnique({
      where: { id },
      select: { ownerId: true, editorId: true },
    });
    if (
      !project ||
      (project.ownerId !== session.user.id &&
        project.editorId !== session.user.id)
    )
      return { kind: "missing" as const };
    if (!canEditPublishingDetails(locked.status))
      return { kind: "closed" as const };
    const updated = await tx.project.update({
      where: { id },
      data: {
        publishCaption: parsed.data.caption.trim(),
        publishDescription: parsed.data.description || null,
      },
      select: { publishCaption: true, publishDescription: true },
    });
    return { kind: "saved" as const, data: updated };
  });

  if (result.kind === "missing") return apiError(404, "Project not found");
  if (result.kind === "closed")
    return apiError(
      409,
      "Publishing details cannot change after publishing starts",
    );
  return NextResponse.json(result.data);
}
