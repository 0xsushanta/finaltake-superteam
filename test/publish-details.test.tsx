import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "../app/api/projects/[id]/publish/route";

const {
  getSessionOrError,
  findProject,
  updateProject,
  transaction,
  lockProject,
  findReview,
  findVideo,
  findGoogleAccount,
  publishToYouTube,
  getDownloadUrl,
} = vi.hoisted(() => ({
  getSessionOrError: vi.fn(),
  findProject: vi.fn(),
  updateProject: vi.fn(),
  transaction: vi.fn(),
  lockProject: vi.fn(),
  findReview: vi.fn(),
  findVideo: vi.fn(),
  findGoogleAccount: vi.fn(),
  publishToYouTube: vi.fn(),
  getDownloadUrl: vi.fn(),
}));

vi.mock("@/lib/api-auth", () => ({ getSessionOrError }));
vi.mock("@/lib/database", () => ({
  prisma: {
    project: { findUnique: findProject, update: updateProject },
    account: { findFirst: findGoogleAccount },
    $transaction: transaction,
  },
}));
vi.mock("@/lib/project-lock", () => ({ lockProject }));
vi.mock("@/lib/youtube", () => ({ publishToYouTube }));
vi.mock("@/lib/storage", () => ({
  getDownloadUrl,
  VIDEO_BUCKET: "assets",
  THUMBNAIL_BUCKET: "assets",
}));

const projectId = "f996e53f-ce8d-4f1d-9b04-e6364cb3c2de";

beforeEach(() => {
  vi.clearAllMocks();
  getSessionOrError.mockResolvedValue({
    session: { user: { id: "owner-1", role: "YOUTUBER" } },
    error: null,
  });
  findProject.mockResolvedValue({
    id: projectId,
    ownerId: "owner-1",
    status: "APPROVED",
    publishCaption: "YouTube caption",
    publishDescription: "YouTube description",
  });
  lockProject.mockResolvedValue({ status: "APPROVED" });
  findReview.mockResolvedValue({ approved: true, videoId: "video-1" });
  findGoogleAccount.mockResolvedValue({ refreshToken: "refresh-token" });
  findVideo.mockResolvedValue({
    id: "video-1",
    projectId,
    type: "EDITED",
    bucketName: "assets",
    objectKey: "edited/video.mp4",
    thumbnailKey: "thumbnails/image.png",
  });
  getDownloadUrl.mockResolvedValue({ url: "https://storage.example/object" });
  publishToYouTube.mockResolvedValue({
    videoId: "youtube-1",
    url: "https://youtube.com/watch?v=youtube-1",
  });
  updateProject.mockResolvedValue({});
  transaction.mockImplementation((callback) =>
    callback({
      project: { findUnique: findProject, update: updateProject },
      review: { findFirst: findReview },
      video: { findFirst: findVideo },
    }),
  );
});

function publish(visibility: string = "public") {
  return POST(
    new Request(`http://localhost/api/projects/${projectId}/publish`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ visibility }),
    }),
    {
      params: Promise.resolve({ id: projectId }),
    },
  );
}

test("publishing needs the saved caption before changing project status", async () => {
  findProject.mockResolvedValue({
    ownerId: "owner-1",
    status: "APPROVED",
    publishCaption: null,
    publishDescription: null,
  });
  const response = await publish();
  expect(response.status).toBe(400);
  expect(await response.json()).toEqual({
    error: "Save a caption before publishing",
  });
  expect(updateProject).not.toHaveBeenCalled();
  expect(publishToYouTube).not.toHaveBeenCalled();
});

test("publishing sends saved metadata and the approved cut thumbnail", async () => {
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response("file bytes"));
  try {
    const response = await publish();
    expect(response.status, JSON.stringify(await response.clone().json())).toBe(
      200,
    );
    expect(publishToYouTube).toHaveBeenCalledWith(
      "owner-1",
      {
        title: "YouTube caption",
        description: "YouTube description",
        visibility: "public",
      },
      expect.anything(),
      expect.anything(),
    );
    expect(findVideo).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "video-1", projectId, type: "EDITED" },
      }),
    );
    expect(fetchMock).toHaveBeenCalledTimes(2);
  } finally {
    fetchMock.mockRestore();
  }
});

test("publishing rejects an unsupported visibility", async () => {
  const response = await publish("friends-only");
  expect(response.status).toBe(400);
  expect(transaction).not.toHaveBeenCalled();
});

test("a failed publish can retry its intact approved cut", async () => {
  findProject.mockResolvedValue({
    ownerId: "owner-1",
    status: "FAILED",
    publishCaption: "YouTube caption",
    publishDescription: "YouTube description",
  });
  lockProject.mockResolvedValue({ status: "FAILED" });
  const fetchMock = vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(async () => new Response("file bytes"));
  try {
    expect((await publish()).status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith({
      where: { id: projectId },
      data: { status: "PUBLISHING" },
    });
    expect(publishToYouTube).toHaveBeenCalledOnce();
  } finally {
    fetchMock.mockRestore();
  }
});

test("publishing asks for Google reconnection before starting an upload", async () => {
  findProject.mockResolvedValue({ ownerId: "owner-1", status: "FAILED" });
  findGoogleAccount.mockResolvedValue(null);

  const response = await publish();

  expect(response.status).toBe(409);
  expect(await response.json()).toEqual({
    error: "Reconnect Google in Settings before publishing to YouTube",
  });
  expect(transaction).not.toHaveBeenCalled();
  expect(publishToYouTube).not.toHaveBeenCalled();
});
