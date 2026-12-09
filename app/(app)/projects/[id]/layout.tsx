import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { projectOwnerHasAccess } from "@/lib/project-billing-access";

export default async function ProjectLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  const { id } = await params;
  const project = await prisma.project.findUnique({ where: { id }, select: { ownerId: true, editorId: true } });
  if (project && project.editorId === session.user.id && !(await projectOwnerHasAccess(project.ownerId))) redirect("/dashboard");
  return children;
}
