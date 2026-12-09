import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { lockProject } from "@/lib/project-lock";

const reviewSchema = z.object({
  approved: z.boolean(),
  note: z.string().max(2000).optional(),
  videoId: z.string().uuid(),
});

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  if (session.user.role !== "YOUTUBER") {
    return NextResponse.json({ error: "Only creators can review" }, { status: 403 });
  }

  const { id } = await params;
  const body = await request.json();
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.flatten() }, { status: 400 });
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (project.ownerId !== session.user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (project.status !== "IN_REVIEW") {
    return NextResponse.json(
      { error: "Project is not in review" },
      { status: 400 },
    );
  }

  const review = await prisma.$transaction(async (tx) => {
    const locked = await lockProject(tx, id);
    if (locked?.status !== "IN_REVIEW") return null;
    const video = await tx.video.findFirst({
      where: { id: parsed.data.videoId, projectId: id, type: "EDITED" },
      select: { id: true },
    });
    if (!video) return null;
    const created = await tx.review.create({
      data: {
        approved: parsed.data.approved,
        note: parsed.data.note,
        videoId: video.id,
        projectId: id,
        reviewerId: session.user.id,
      },
    });
    await tx.project.update({
      where: { id },
      data: { status: parsed.data.approved ? "APPROVED" : "REVISION_REQUESTED" },
    });
    return created;
  });
  if (!review) return NextResponse.json({ error: "Project or edited video is no longer reviewable" }, { status: 409 });

  return NextResponse.json(review, { status: 201 });
}
