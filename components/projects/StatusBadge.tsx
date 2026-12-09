const statusConfig: Record<string, { label: string; className: string }> = {
  DRAFT: { label: "Draft", className: "bg-panel text-soft-ink" },
  IN_PROGRESS: { label: "In progress", className: "bg-brand-soft text-brand" },
  IN_REVIEW: { label: "In review", className: "bg-[#342817] text-[#e8c47a]" },
  REVISION_REQUESTED: { label: "Revision", className: "bg-[#342817] text-[#e8c47a]" },
  APPROVED: { label: "Approved", className: "bg-signal text-signal-ink" },
  PUBLISHING: { label: "Publishing…", className: "bg-brand-soft text-brand" },
  PUBLISHED: { label: "Published", className: "bg-signal text-signal-ink" },
  FAILED: { label: "Failed", className: "bg-danger-soft text-danger-ink" },
};

export default function StatusBadge({ status }: { status: string }) {
  const config = statusConfig[status] || { label: status, className: "bg-panel text-soft-ink" };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${config.className}`}
    >
      {config.label}
    </span>
  );
}
