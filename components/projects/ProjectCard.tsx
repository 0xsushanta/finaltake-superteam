import { Clock, MessageSquare, Film } from "lucide-react";
import StatusBadge from "@/components/projects/StatusBadge";
import { Flow } from "@/components/ui/Flow";

type ProjectCardProps = {
  id: string;
  title: string;
  status: string;
  deadline?: string | null;
  owner: { name: string; image?: string | null };
  editor?: { name: string; image?: string | null } | null;
  _count: { videos: number; comments: number };
  updatedAt: string;
};

export default function ProjectCard({ project }: { project: ProjectCardProps }) {
  return (
    <a
      href={`/projects/${project.id}`}
      className="surface-card block p-5 transition-colors hover:bg-panel"
    >
      <div className="mb-3 flex items-start justify-between">
        <h3 className="font-display text-lg font-semibold text-ink">
          {project.title}
        </h3>
        <StatusBadge status={project.status} />
      </div>

      <div className="mb-4 flex items-center gap-4 text-xs text-muted-ink">
        <span className="flex items-center gap-1">
          <Film className="h-3.5 w-3.5" />
          <Flow value={project._count.videos} /> video{project._count.videos !== 1 ? "s" : ""}
        </span>
        <span className="flex items-center gap-1">
          <MessageSquare className="h-3.5 w-3.5" />
          <Flow value={project._count.comments} />
        </span>
        {project.deadline && (
          <span className="flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {new Date(project.deadline).toLocaleDateString()}
          </span>
        )}
      </div>

      <div className="flex items-center gap-2 text-xs text-soft-ink">
        <span>{project.owner.name}</span>
        {project.editor && (
          <>
            <span className="text-muted-ink">&rarr;</span>
            <span>{project.editor.name}</span>
          </>
        )}
      </div>
    </a>
  );
}
