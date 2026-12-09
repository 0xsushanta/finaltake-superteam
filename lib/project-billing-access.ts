import { creatorBilling } from "@/lib/creator-billing";
import { prisma } from "@/lib/database";

export async function projectOwnerHasAccess(ownerId: string): Promise<boolean> {
  return (await creatorBilling(ownerId)).active;
}

export async function editorProjectOwnerId(request: Request): Promise<string | null> {
  const path = new URL(request.url).pathname;
  const projectMatch = path.match(/^\/api\/projects\/([^/]+)/);
  if (projectMatch) {
    const project = await prisma.project.findUnique({ where: { id: projectMatch[1] }, select: { ownerId: true } });
    return project?.ownerId ?? null;
  }
  const videoMatch = path.match(/^\/api\/videos\/([^/]+)(?:\/download)?$/);
  if (videoMatch) {
    const video = await prisma.video.findUnique({ where: { id: videoMatch[1] }, select: { project: { select: { ownerId: true } } } });
    return video?.project.ownerId ?? null;
  }
  if (path.startsWith("/api/upload/")) {
    const body = await request.clone().json().catch(() => null) as { projectId?: unknown; uploadSessionId?: unknown } | null;
    if (typeof body?.projectId === "string") {
      const project = await prisma.project.findUnique({ where: { id: body.projectId }, select: { ownerId: true } });
      return project?.ownerId ?? null;
    }
    if (typeof body?.uploadSessionId === "string") {
      const upload = await prisma.uploadSession.findUnique({ where: { id: body.uploadSessionId }, select: { projectId: true } });
      if (!upload) return null;
      const project = await prisma.project.findUnique({ where: { id: upload.projectId }, select: { ownerId: true } });
      return project?.ownerId ?? null;
    }
    return null;
  }
  return null;
}
