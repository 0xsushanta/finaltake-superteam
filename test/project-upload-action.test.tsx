import { renderToStaticMarkup } from "react-dom/server";
import { expect, test, vi } from "vitest";
import ProjectPage from "../app/(app)/projects/[id]/page";

const { getSession, findProject, findGoogleAccount, getCommentPage } = vi.hoisted(() => ({
  getSession: vi.fn(),
  findProject: vi.fn(),
  findGoogleAccount: vi.fn(),
  getCommentPage: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/database", () => ({
  prisma: {
    project: { findFirst: findProject },
    account: { findFirst: findGoogleAccount },
  },
}));
vi.mock("@/lib/comment-page", () => ({ getCommentPage }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/components/review/CommentThread", () => ({ default: () => null }));
vi.mock("@/components/projects/PublishingDetails", () => ({
  default: () => null,
}));
vi.mock("@/components/video/DownloadVideoButton", () => ({
  default: () => null,
}));
vi.mock("@/components/video/DeleteVideoButton", () => ({
  default: ({ fileName }: { fileName: string }) => (
    <button>Delete {fileName}</button>
  ),
}));

const project = {
  id: "project-1",
  ownerId: "owner-1",
  editorId: "editor-1",
  title: "First cut",
  description: null,
  deadline: null,
  status: "IN_PROGRESS",
  youtubeUrl: null,
  owner: { name: "Creator" },
  editor: { name: "Editor" },
  videos: [],
  reviews: [],
};

test("creator can add clips after an editor joins", async () => {
  getSession.mockResolvedValue({ user: { id: "owner-1", role: "YOUTUBER" } });
  findProject.mockResolvedValue(project);
  getCommentPage.mockResolvedValue({ comments: [], hasMore: false });

  const html = renderToStaticMarkup(
    await ProjectPage({ params: Promise.resolve({ id: project.id }) }),
  );

  expect(html).toContain('href="/projects/project-1/upload"');
  expect(html).toContain("Add clips");
});

test("creator can delete source footage and editor cuts", async () => {
  getSession.mockResolvedValue({ user: { id: "owner-1", role: "YOUTUBER" } });
  findProject.mockResolvedValue({
    ...project,
    videos: [
      {
        id: "raw-1",
        type: "RAW",
        uploadedById: "owner-1",
        fileName: "source.mp4",
        fileSize: BigInt(1024),
      },
      {
        id: "cut-1",
        type: "EDITED",
        uploadedById: "editor-1",
        fileName: "cut.mp4",
        fileSize: BigInt(1024),
      },
    ],
  });
  getCommentPage.mockResolvedValue({ comments: [], hasMore: false });

  const html = renderToStaticMarkup(
    await ProjectPage({ params: Promise.resolve({ id: project.id }) }),
  );
  expect(html).toContain("Delete source.mp4");
  expect(html).toContain("Delete cut.mp4");
});

test("editor can delete their cut but cannot delete creator footage", async () => {
  getSession.mockResolvedValue({ user: { id: "editor-1", role: "EDITOR" } });
  findProject.mockResolvedValue({
    ...project,
    videos: [
      {
        id: "raw-1",
        type: "RAW",
        uploadedById: "owner-1",
        fileName: "source.mp4",
        fileSize: BigInt(1024),
      },
      {
        id: "cut-1",
        type: "EDITED",
        uploadedById: "editor-1",
        fileName: "cut.mp4",
        fileSize: BigInt(1024),
      },
    ],
  });
  getCommentPage.mockResolvedValue({ comments: [], hasMore: false });

  const html = renderToStaticMarkup(
    await ProjectPage({ params: Promise.resolve({ id: project.id }) }),
  );
  expect(html).not.toContain("Delete source.mp4");
  expect(html).toContain("Delete cut.mp4");
});
