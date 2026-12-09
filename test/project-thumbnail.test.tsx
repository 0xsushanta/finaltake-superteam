import { beforeEach, expect, test, vi } from "vitest";
import { DELETE, GET } from "../app/api/projects/[id]/thumbnail/route";

const {
  getSessionOrError,
  findVideo,
  updateVideo,
  transaction,
  lockProject,
  getDownloadUrl,
  deleteObjectQuietly,
} = vi.hoisted(() => ({
  getSessionOrError: vi.fn(),
  findVideo: vi.fn(),
  updateVideo: vi.fn(),
  transaction: vi.fn(),
  lockProject: vi.fn(),
  getDownloadUrl: vi.fn(),
  deleteObjectQuietly: vi.fn(),
}));

vi.mock("@/lib/api-auth", () => ({ getSessionOrError }));
vi.mock("@/lib/database", () => ({
  prisma: {
    video: { findFirst: findVideo },
    $transaction: transaction,
  },
}));
vi.mock("@/lib/project-lock", () => ({ lockProject }));
vi.mock("@/lib/storage", () => ({
  getDownloadUrl,
  deleteObjectQuietly,
  THUMBNAIL_BUCKET: "assets",
}));

const projectId = "f996e53f-ce8d-4f1d-9b04-e6364cb3c2de";
const videoId = "77a3e57d-0d62-4f62-b7bb-2f6ce875a7f1";
const requestUrl = `http://localhost/api/projects/${projectId}/thumbnail?videoId=${videoId}`;
const params = { params: Promise.resolve({ id: projectId }) };

beforeEach(() => {
  vi.clearAllMocks();
  getSessionOrError.mockResolvedValue({
    session: { user: { id: "editor-1" } },
    error: null,
  });
  findVideo.mockResolvedValue({
    id: videoId,
    thumbnailKey: "thumbnails/image.png",
  });
  lockProject.mockResolvedValue({ status: "APPROVED" });
  getDownloadUrl.mockResolvedValue({ url: "https://storage.example/image" });
  updateVideo.mockResolvedValue({});
  deleteObjectQuietly.mockResolvedValue(true);
  transaction.mockImplementation((callback) =>
    callback({
      video: { findFirst: findVideo, update: updateVideo },
    }),
  );
});

test("a collaborator can preview and remove an approved cut thumbnail", async () => {
  const preview = await GET(new Request(requestUrl), params);
  expect(preview.status).toBe(200);
  expect(await preview.json()).toEqual({
    url: "https://storage.example/image",
  });
  expect(findVideo).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining({
        project: { OR: [{ ownerId: "editor-1" }, { editorId: "editor-1" }] },
      }),
    }),
  );

  const removed = await DELETE(
    new Request(requestUrl, { method: "DELETE" }),
    params,
  );
  expect(removed.status).toBe(200);
  expect(updateVideo).toHaveBeenCalledWith({
    where: { id: videoId },
    data: { thumbnailKey: null },
  });
  expect(deleteObjectQuietly).toHaveBeenCalledWith(
    "assets",
    "thumbnails/image.png",
  );
});

test("a missing membership or started publish blocks thumbnail changes", async () => {
  findVideo.mockResolvedValueOnce(null);
  expect((await GET(new Request(requestUrl), params)).status).toBe(404);
  lockProject.mockResolvedValue({ status: "PUBLISHING" });
  expect(
    (await DELETE(new Request(requestUrl, { method: "DELETE" }), params))
      .status,
  ).toBe(409);
  expect(updateVideo).not.toHaveBeenCalled();
});
