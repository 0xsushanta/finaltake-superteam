import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import Button from "@/components/ui/Button";
import ProjectList from "@/components/projects/ProjectList";
import type { Metadata } from "next";
import { chatCutoff } from "@/lib/chat-retention";
import { projectOwnerHasAccess } from "@/lib/project-billing-access";
import { creatorBilling } from "@/lib/creator-billing";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const user = session.user as typeof session.user & { role: string };
  const role = user.role;
  const billing = role === "YOUTUBER" ? await creatorBilling(user.id) : null;
  if (billing && !billing.active) redirect("/billing");

  const allProjects = await prisma.project.findMany({
    where:
      role === "YOUTUBER"
        ? { ownerId: session.user.id }
        : { editorId: session.user.id },
    include: {
      owner: { select: { id: true, name: true, image: true } },
      editor: { select: { id: true, name: true, image: true } },
      _count: {
        select: {
          videos: true,
          comments: { where: { createdAt: { gt: chatCutoff() } } },
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const access = role === "EDITOR" ? await Promise.all(allProjects.map((project) => projectOwnerHasAccess(project.ownerId))) : null;
  const projects = access ? allProjects.filter((_, index) => access[index]) : allProjects;

  return (
    <>
      {billing && (
        <div className="surface-card mb-7 flex flex-wrap items-center justify-between gap-4 p-5">
          <div>
            <p className="font-semibold text-ink">{billing.active ? "Creator access" : "Your trial has ended"}</p>
            <p className="mt-1 text-sm text-soft-ink">{billing.active ? `Access through ${billing.accessUntil.toLocaleDateString()}.` : "Pay $5 in devnet SOL for one month of access."}</p>
          </div>
          <Link href="/billing" className="billing-primary-button">{billing.active ? "Manage billing" : "Pay for access"}</Link>
        </div>
      )}
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-semibold text-ink">
            Projects
          </h1>
          <p className="mt-1 text-sm text-soft-ink">
            {role === "YOUTUBER"
              ? "Review the work in progress and start your next video."
              : "Your assigned projects and the latest cuts."}
          </p>
        </div>
        {role === "YOUTUBER" && projects.length > 0 && (
          <Button href="/projects/new" size="sm">
            New project
          </Button>
        )}
      </div>

      {projects.length === 0 ? (
        <div className="surface-card flex flex-col items-start justify-center px-6 py-14 sm:px-10">
          <h2 className="font-display text-lg font-semibold text-ink">
            No projects yet
          </h2>
          <p className="mt-1 text-sm text-soft-ink">
            {role === "YOUTUBER"
              ? "Create a project to share footage and work with an editor."
              : "A project will appear here when a creator invites you."}
          </p>
          {role === "YOUTUBER" && (
            <Button href="/projects/new" size="sm" className="mt-4">
              Create project
            </Button>
          )}
        </div>
      ) : (
        <ProjectList
          projects={projects.map((project) => ({
            ...project,
            deadline: project.deadline?.toISOString() ?? null,
            updatedAt: project.updatedAt.toISOString(),
          }))}
        />
      )}
    </>
  );
}
