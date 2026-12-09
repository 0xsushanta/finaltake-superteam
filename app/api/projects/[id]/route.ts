import { NextResponse } from "next/server";
import { prisma } from "@/lib/database";
import { getSessionOrError } from "@/lib/api-auth";
import { getCommentPage } from "@/lib/comment-page";
import { serializeVideo } from "@/lib/api-response";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;

  const { id } = await params;

  const project = await prisma.project.findFirst({
    where: { id, OR: [{ ownerId: session.user.id }, { editorId: session.user.id }] },
    include: {
      owner: { select: { id: true, name: true, email: true, image: true } },
      editor: { select: { id: true, name: true, email: true, image: true } },
      videos: { orderBy: { createdAt: "desc" }, take: 100 },
      reviews: {
        orderBy: { createdAt: "desc" },
        take: 100,
        include: { reviewer: { select: { name: true } } },
      },
    },
  });

  if (!project) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  const commentPage = await getCommentPage(id, session.user.id);

  return NextResponse.json({
    ...project,
    videos: project.videos.map(serializeVideo),
    comments: commentPage.comments,
    hasOlderComments: commentPage.hasMore,
  });
}
