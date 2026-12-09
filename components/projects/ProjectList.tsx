"use client";

import { useMemo } from "react";
import { Search, X } from "lucide-react";
import ProjectCard from "@/components/projects/ProjectCard";
import { useProjectStore } from "@/stores/project-store";
import { useProjects, type ProjectListItem } from "@/hooks/use-projects";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Toggle, ToggleGroup } from "@ui-sdk/react/toggle";
import { Button } from "@ui-sdk/react/button";
import { Flow } from "@/components/ui/Flow";

const STATUS_FILTERS = [
  { value: null, label: "All" },
  { value: "DRAFT", label: "Draft" },
  { value: "IN_PROGRESS", label: "In progress" },
  { value: "IN_REVIEW", label: "In review" },
  { value: "REVISION_REQUESTED", label: "Revision" },
  { value: "APPROVED", label: "Approved" },
  { value: "PUBLISHED", label: "Published" },
] as const;

export default function ProjectList({
  projects: initialProjects,
}: {
  projects: ProjectListItem[];
}) {
  const { data: projects = initialProjects } = useProjects(initialProjects);
  const status = useProjectStore((s) => s.filters.status);
  const search = useProjectStore((s) => s.filters.search);
  const setStatusFilter = useProjectStore((s) => s.setStatusFilter);
  const setSearch = useProjectStore((s) => s.setSearch);
  const resetFilters = useProjectStore((s) => s.resetFilters);

  const visibleProjects = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      if (status && project.status !== status) return false;
      if (!query) return true;

      return (
        project.title.toLowerCase().includes(query) ||
        project.owner.name.toLowerCase().includes(query) ||
        project.editor?.name.toLowerCase().includes(query) === true
      );
    });
  }, [projects, search, status]);

  const isFiltering = status !== null || search.trim().length > 0;

  return (
    <div className="space-y-4">
      <div className="surface-card flex flex-col gap-3 p-4 lg:flex-row lg:items-center lg:justify-between">
        <Field className="relative block lg:max-w-xs lg:flex-1">
          <FieldLabel className="sr-only">Search projects</FieldLabel>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-ink" />
          <Input
            type="search"
            value={search}
            onValueChange={setSearch}
            placeholder="Search projects"
            className="w-full rounded-xl border border-stroke bg-surface py-2 pl-9 pr-3 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          />
        </Field>

        <ToggleGroup
          aria-label="Project status"
          value={[status ?? "all"]}
          deselectable={false}
          onValueChange={(values) =>
            setStatusFilter(values[0] === "all" ? null : values[0])
          }
          className="flex flex-wrap items-center gap-1.5"
        >
          {STATUS_FILTERS.map((filter) => {
            const active = status === filter.value;
            return (
              <Toggle
                key={filter.label}
                value={filter.value ?? "all"}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? "bg-[#fafafa] text-[#111113]"
                    : "bg-panel text-soft-ink hover:bg-stroke hover:text-ink"
                }`}
              >
                {filter.label}
              </Toggle>
            );
          })}
        </ToggleGroup>
      </div>

      {isFiltering && (
        <div className="flex items-center justify-between gap-3 text-xs text-muted-ink">
          <span>
            Showing <Flow value={visibleProjects.length} /> of <Flow value={projects.length} />{" "}
            {projects.length === 1 ? "project" : "projects"}
          </span>
          <Button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-soft-ink transition hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
            Clear filters
          </Button>
        </div>
      )}

      {visibleProjects.length === 0 ? (
        <div className="surface-card flex flex-col items-center justify-center py-16 text-center">
          <h2 className="font-display text-lg font-semibold text-ink">
            No projects match your filters
          </h2>
          <p className="mt-1 text-sm text-soft-ink">
            Try a different search term or status.
          </p>
          <Button
            type="button"
            onClick={resetFilters}
            className="mt-4 text-sm font-medium text-brand transition hover:underline"
          >
            Clear filters
          </Button>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleProjects.map((project) => (
            <ProjectCard key={project.id} project={project} />
          ))}
        </div>
      )}
    </div>
  );
}
