import { beforeEach, expect, test, vi } from "vitest";
import { DELETE } from "../app/api/videos/[id]/route";
import { canDeleteVideo } from "../lib/video-delete-access";

const {
  getSessionOrError,
  transaction,
  findVideo,
  findLatestCut,
  deleteVideo,
  findReview,
  deleteReviews,
  updateProject,
  lockProject,
  deleteObjectQuietly,
  invalidateProjectCache,
} = vi.hoisted(() => ({
  getSessionOrError: vi.fn(),
  transaction: vi.fn(),
  findVideo: vi.fn(),
  findLatestCut: vi.fn(),
  deleteVideo: vi.fn(),
  findReview: vi.fn(),
  deleteReviews: vi.fn(),
  updateProject: vi.fn(),
  lockProject: vi.fn(),
  deleteObjectQuietly: vi.fn(),
  invalidateProjectCache: vi.fn(),
}));

vi.mock("@/lib/api-auth", () => ({ getSessionOrError }));
vi.mock("@/lib/database", () => ({ prisma: { $transaction: transaction } }));
vi.mock("@/lib/project-lock", () => ({ lockProject }));
vi.mock("@/lib/storage", () => ({
  deleteObjectQuietly,
  THUMBNAIL_BUCKET: "assets",
}));
vi.mock("@/lib/cache", () => ({ invalidateProjectCache }));

const projectId = "project-1";
const videoId = "video-1";
const project = {
  ownerId: "creator-1",
  editorId: "editor-1",
  status: "IN_REVIEW" as const,
};
const editedVideo = {
  id: videoId,
  type: "EDITED" as const,
  uploadedById: "editor-1",
  projectId,
  bucketName: "assets",
  objectKey: "edited/video-1.mp4",
  thumbnailKey: "thumbnails/video-1.png",
  project,
};

function removeAs(userId: string) {
  getSessionOrError.mockResolvedValue({
    session: { user: { id: userId } },
    error: null,
  });
  return DELETE(
    new Request(`http://localhost/api/videos/${videoId}`, { method: "DELETE" }),
    {
      params: Promise.resolve({ id: videoId }),
    },
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  findVideo.mockImplementation(async ({ select }) =>
    Object.keys(select).length === 1 ? { projectId } : editedVideo,
  );
  findLatestCut.mockResolvedValue({ id: videoId });
  findReview.mockResolvedValue(null);
  lockProject.mockResolvedValue({ id: projectId, status: "IN_REVIEW" });
  deleteObjectQuietly.mockResolvedValue(true);
  transaction.mockImplementation((callback) =>
    callback({
      video: {
        findUnique: findVideo,
        findFirst: findLatestCut,
        delete: deleteVideo,
      },
      review: { findFirst: findReview, deleteMany: deleteReviews },
      project: { update: updateProject },
    }),
  );
});

test("permissions follow the uploader and project owner", () => {
  expect(canDeleteVideo(project, editedVideo, "editor-1")).toBe(true);
  expect(canDeleteVideo(project, editedVideo, "creator-1")).toBe(true);
  expect(canDeleteVideo(project, editedVideo, "stranger")).toBe(false);
  const raw = { type: "RAW" as const, uploadedById: "creator-1" };
  expect(canDeleteVideo(project, raw, "creator-1")).toBe(true);
  expect(canDeleteVideo(project, raw, "editor-1")).toBe(false);
  expect(
    canDeleteVideo(
      { ...project, status: "PUBLISHING" },
      editedVideo,
      "creator-1",
    ),
  ).toBe(false);
});

test("editor and creator can remove an editor cut awaiting review", async () => {
  expect((await removeAs("editor-1")).status).toBe(200);
  expect(updateProject).toHaveBeenCalledWith({
    where: { id: projectId },
    data: { status: "IN_PROGRESS" },
  });
  expect(deleteReviews).toHaveBeenCalledWith({ where: { projectId, videoId } });
  expect(deleteVideo).toHaveBeenCalledWith({ where: { id: videoId } });
  expect(deleteObjectQuietly).toHaveBeenCalledWith(
    "assets",
    "edited/video-1.mp4",
  );
  expect(deleteObjectQuietly).toHaveBeenCalledWith(
    "assets",
    "thumbnails/video-1.png",
  );
  expect(invalidateProjectCache).toHaveBeenCalledWith(projectId);

  expect((await removeAs("creator-1")).status).toBe(200);
});

test("editor cannot remove creator footage and strangers cannot remove any video", async () => {
  findVideo.mockImplementation(async ({ select }) =>
    Object.keys(select).length === 1
      ? { projectId }
      : { ...editedVideo, type: "RAW", uploadedById: "creator-1" },
  );
  expect((await removeAs("editor-1")).status).toBe(403);
  expect(deleteVideo).not.toHaveBeenCalled();
  expect((await removeAs("creator-1")).status).toBe(200);

  findVideo.mockImplementation(async ({ select }) =>
    Object.keys(select).length === 1 ? { projectId } : editedVideo,
  );
  expect((await removeAs("stranger")).status).toBe(403);
});

test("publishing blocks deletion and a withdrawn approved cut loses approval", async () => {
  lockProject.mockResolvedValue({ id: projectId, status: "PUBLISHED" });
  expect((await removeAs("creator-1")).status).toBe(409);
  expect(deleteVideo).not.toHaveBeenCalled();

  lockProject.mockResolvedValue({ id: projectId, status: "APPROVED" });
  findReview.mockResolvedValue({ videoId });
  expect((await removeAs("creator-1")).status).toBe(200);
  expect(updateProject).toHaveBeenCalledWith({
    where: { id: projectId },
    data: { status: "IN_PROGRESS" },
  });
});

test("already deleted videos return not found", async () => {
  findVideo.mockResolvedValue(null);
  expect((await removeAs("creator-1")).status).toBe(404);
});
