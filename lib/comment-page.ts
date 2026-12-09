import { prisma } from "@/lib/database";
import { chatCutoff } from "@/lib/chat-retention";

export const COMMENT_PAGE_SIZE = 100;

export async function getCommentPage(projectId: string, userId: string, before?: { createdAt: Date; id: string }) {
  const rows = await prisma.comment.findMany({
    where: {
      projectId,
      project: { is: { OR: [{ ownerId: userId }, { editorId: userId }] } },
      createdAt: { gt: chatCutoff() },
      ...(before ? {
        OR: [
          { createdAt: { lt: before.createdAt } },
          { createdAt: before.createdAt, id: { lt: before.id } },
        ],
      } : {}),
    },
    include: { author: { select: { name: true, image: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: COMMENT_PAGE_SIZE + 1,
  });
  return { comments: rows.slice(0, COMMENT_PAGE_SIZE).reverse(), hasMore: rows.length > COMMENT_PAGE_SIZE };
}
