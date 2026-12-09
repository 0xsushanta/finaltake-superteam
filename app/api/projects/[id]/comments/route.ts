import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { createAndPublishComment } from "@/lib/chat";
import { z } from "zod";
import { getSessionOrError } from "@/lib/api-auth";
import { getCommentPage } from "@/lib/comment-page";

const commentSchema = z.object({
  body: z.string().min(1).max(5000),
  timestamp: z.number().int().min(0).optional(),
});

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, OR: [{ ownerId: session.user.id }, { editorId: session.user.id }] },
    select: { id: true },
  });
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const url = new URL(request.url);
  const beforeDate = url.searchParams.get("beforeDate");
  const beforeId = url.searchParams.get("beforeId");
  if ((beforeDate === null) !== (beforeId === null) ||
    (beforeDate !== null && (!Number.isFinite(Date.parse(beforeDate)) || !beforeId))) {
    return NextResponse.json({ error: "Invalid comment cursor" }, { status: 400 });
  }
  const page = await getCommentPage(id, session.user.id, beforeDate && beforeId ? {
    createdAt: new Date(beforeDate), id: beforeId,
  } : undefined);
  return NextResponse.json({
    comments: page.comments.map((comment) => ({ ...comment, createdAt: comment.createdAt.toISOString() })),
    hasMore: page.hasMore,
  });
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const { id } = await params;
  const body = await request.json();
  const parsed = commentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const project = await prisma.project.findUnique({ where: { id } });
  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  if (
    project.ownerId !== session.user.id &&
    project.editorId !== session.user.id
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const comment = await createAndPublishComment(
    id,
    session.user.id,
    parsed.data.body,
    parsed.data.timestamp,
  );

  return NextResponse.json(comment, { status: 201 });
}
