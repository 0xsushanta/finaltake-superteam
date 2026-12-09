import { redirect, notFound } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/database";
import { ArrowLeft, Upload, Youtube } from "lucide-react";
import StatusBadge from "@/components/projects/StatusBadge";
import InviteEditor from "@/components/projects/InviteEditor";
import PublishButton from "@/components/projects/PublishButton";
import PublishingDetails from "@/components/projects/PublishingDetails";
import DownloadVideoButton from "@/components/video/DownloadVideoButton";
import DeleteVideoButton from "@/components/video/DeleteVideoButton";
import CommentThread from "@/components/review/CommentThread";
import ReviewPanel from "@/components/review/ReviewPanel";
import Button from "@/components/ui/Button";
import type { Metadata } from "next";
import { getCommentPage } from "@/lib/comment-page";
import { getVideoUploadAccess } from "@/lib/upload-access";
import { canEditPublishingDetails } from "@/lib/publishing-details";
import { canDeleteVideo } from "@/lib/video-delete-access";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");

  const { id } = await params;
  const project = await prisma.project.findFirst({
    where: {
      id,
      OR: [{ ownerId: session.user.id }, { editorId: session.user.id }],
    },
    include: {
      owner: { select: { id: true, name: true, email: true, image: true } },
      editor: { select: { id: true, name: true, email: true, image: true } },
      videos: { orderBy: [{ createdAt: "desc" }, { id: "desc" }] },
      reviews: {
        orderBy: { createdAt: "desc" },
        include: { reviewer: { select: { name: true } } },
      },
    },
  });

  if (!project) notFound();
  const commentPage = await getCommentPage(id, session.user.id);

  const isOwner = project.ownerId === session.user.id;
  const isEditor = project.editorId === session.user.id;
  const googleAccount = isOwner
    ? await prisma.account.findFirst({
        where: { userId: session.user.id, providerId: "google" },
        select: { refreshToken: true },
      })
    : null;
  const canUploadSource = getVideoUploadAccess(
    project,
    session.user.id,
    session.user.role,
    "RAW",
  ).allowed;
  const rawVideos = project.videos.filter((v) => v.type === "RAW");
  const editedVideos = project.videos.filter((v) => v.type === "EDITED");
  const latestEdited = editedVideos[0];
  const approvedVideoId = project.reviews.find(
    (review) => review.approved,
  )?.videoId;
  const publishingVideo = [
    "APPROVED",
    "PUBLISHING",
    "PUBLISHED",
    "FAILED",
  ].includes(project.status)
    ? (editedVideos.find((video) => video.id === approvedVideoId) ??
      latestEdited)
    : latestEdited;

  return (
    <>
      <a
        href="/dashboard"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-soft-ink transition hover:text-ink"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to projects
      </a>

      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <h1 className="font-display text-3xl font-semibold text-ink">
              {project.title}
            </h1>
            <StatusBadge status={project.status} />
          </div>
          {project.description && (
            <p className="max-w-2xl text-sm text-soft-ink">
              {project.description}
            </p>
          )}
          <div className="mt-2 flex items-center gap-4 text-xs text-muted-ink">
            <span>Creator: {project.owner.name}</span>
            {project.editor && <span>Editor: {project.editor.name}</span>}
            {project.deadline && (
              <span>
                Deadline: {new Date(project.deadline).toLocaleDateString()}
              </span>
            )}
          </div>
        </div>

        <div className="flex gap-2">
          {canUploadSource && (
            <Button href={`/projects/${id}/upload`} size="sm">
              <Upload className="h-4 w-4" />
              Add clips
            </Button>
          )}
          {isEditor &&
            (project.status === "IN_PROGRESS" ||
              project.status === "REVISION_REQUESTED") && (
              <Button href={`/projects/${id}/upload`} size="sm">
                <Upload className="h-4 w-4" />
                Upload cut
              </Button>
            )}
          {isOwner && ["APPROVED", "FAILED"].includes(project.status) && (
            <PublishButton
              projectId={id}
              hasCaption={Boolean(project.publishCaption?.trim())}
              hasGoogleAccess={Boolean(googleAccount?.refreshToken)}
              retry={project.status === "FAILED"}
            />
          )}
          {project.youtubeUrl && (
            <Button
              href={project.youtubeUrl}
              variant="secondary"
              size="sm"
              target="_blank"
            >
              <Youtube className="h-4 w-4" />
              View on YouTube
            </Button>
          )}
        </div>
      </div>

      {isOwner && !project.editor && (
        <div className="surface-card mb-6 p-5">
          <h3 className="mb-3 font-display text-base font-semibold text-ink">
            Invite an editor
          </h3>
          <InviteEditor projectId={id} />
        </div>
      )}

      <PublishingDetails
        projectId={id}
        caption={project.publishCaption}
        description={project.publishDescription}
        videoId={publishingVideo?.id ?? null}
        thumbnailKey={publishingVideo?.thumbnailKey ?? null}
        editable={canEditPublishingDetails(project.status)}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {rawVideos.length > 0 && (
            <div className="surface-card p-5">
              <h3 className="mb-3 font-display text-base font-semibold text-ink">
                Source footage
              </h3>
              <div className="space-y-2">
                {rawVideos.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-lg bg-panel px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {v.fileName}
                      </p>
                      <p className="text-xs text-muted-ink">
                        {(Number(v.fileSize) / (1024 * 1024)).toFixed(1)} MB
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <DownloadVideoButton projectId={id} videoId={v.id} />
                      {canDeleteVideo(project, v, session.user.id) && (
                        <DeleteVideoButton
                          videoId={v.id}
                          fileName={v.fileName}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {editedVideos.length > 0 && (
            <div className="surface-card p-5">
              <h3 className="mb-3 font-display text-base font-semibold text-ink">
                Editor cuts
              </h3>
              <div className="space-y-2">
                {editedVideos.map((v) => (
                  <div
                    key={v.id}
                    className="flex items-center justify-between rounded-lg bg-panel px-4 py-3"
                  >
                    <div>
                      <p className="text-sm font-medium text-ink">
                        {v.fileName}
                      </p>
                      <p className="text-xs text-muted-ink">
                        {(Number(v.fileSize) / (1024 * 1024)).toFixed(1)} MB
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isOwner ? (
                        <DownloadVideoButton projectId={id} videoId={v.id} />
                      ) : (
                        <span className="text-xs text-muted-ink">
                          Editor upload
                        </span>
                      )}
                      {canDeleteVideo(project, v, session.user.id) && (
                        <DeleteVideoButton
                          videoId={v.id}
                          fileName={v.fileName}
                        />
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {project.reviews.length > 0 && (
            <div className="surface-card p-5">
              <h3 className="mb-3 font-display text-base font-semibold text-ink">
                Review history
              </h3>
              <div className="space-y-2">
                {project.reviews.map((r) => (
                  <div
                    key={r.id}
                    className={`rounded-lg px-4 py-3 ${r.approved ? "bg-signal/50" : "bg-[#342817]"}`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-xs font-medium ${r.approved ? "text-signal-ink" : "text-[#e8c47a]"}`}
                      >
                        {r.approved ? "Approved" : "Revision requested"}
                      </span>
                      <span className="text-xs text-muted-ink">
                        by {r.reviewer.name} on{" "}
                        {new Date(r.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                    {r.note && (
                      <p className="mt-1 text-sm text-soft-ink">{r.note}</p>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="space-y-4">
          {isOwner && project.status === "IN_REVIEW" && latestEdited && (
            <ReviewPanel projectId={id} videoId={latestEdited.id} />
          )}

          <CommentThread
            projectId={id}
            hasOlder={commentPage.hasMore}
            comments={commentPage.comments.map((c) => ({
              ...c,
              createdAt: c.createdAt.toISOString(),
            }))}
          />
        </div>
      </div>
    </>
  );
}
