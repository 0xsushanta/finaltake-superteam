import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { AlertCircle, ArrowLeft, CheckCircle } from "lucide-react";
import VideoUploader from "@/components/video/VideoUploader";
import StatusBadge from "@/components/projects/StatusBadge";
import Button from "@/components/ui/Button";
import { getVideoUploadAccess } from "@/lib/upload-access";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Upload Video" };

export default async function UploadPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { id } = await params;
  const project = await prisma.project.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      ownerId: true,
      editorId: true,
    },
  });

  if (!project) notFound();

  const isOwner = project.ownerId === session.user.id;
  const isEditor = project.editorId === session.user.id;

  if (!isOwner && !isEditor) notFound();

  const uploadType = isOwner ? "RAW" : "EDITED";
  const access = getVideoUploadAccess(
    project,
    session.user.id,
    session.user.role,
    uploadType,
  );
  const awaitingReview =
    uploadType === "EDITED" && project.status === "IN_REVIEW";

  return (
    <div className="mx-auto max-w-lg">
      <a
        href={`/projects/${id}`}
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-soft-ink transition hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to project
      </a>

      <div className="mb-2 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-semibold text-ink">
          {awaitingReview
            ? "Cut awaiting review"
            : `Upload ${uploadType === "RAW" ? "source footage" : "an editor cut"}`}
        </h1>
        <StatusBadge status={project.status} />
      </div>
      <p className="mb-6 text-sm text-soft-ink">
        {awaitingReview
          ? `The cut for ${project.title} is ready for the creator to review.`
          : uploadType === "RAW"
            ? `Add footage for ${project.title}. Your editor can use it to make the first cut.`
            : `Upload a cut for ${project.title}. The creator can review it when the upload finishes.`}
      </p>

      {access.allowed ? (
        <VideoUploader projectId={id} type={uploadType} />
      ) : (
        <div className="surface-card p-6">
          {awaitingReview ? (
            <div
              className="flex items-start gap-3 rounded-xl border border-signal bg-signal/40 p-4 text-sm text-signal-ink"
              role="status"
            >
              <CheckCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Cut submitted</p>
                <p className="mt-1">
                  The creator can review it now. You can upload another cut if
                  they request a revision.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex items-start gap-3 rounded-xl border border-danger-stroke bg-danger-soft p-4 text-sm text-danger-ink">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-semibold">Uploads are not available</p>
                <p className="mt-1">{access.error}</p>
              </div>
            </div>
          )}
          <Button
            href={`/projects/${id}`}
            variant="secondary"
            fullWidth
            className="mt-4"
          >
            Back to project
          </Button>
        </div>
      )}
    </div>
  );
}
