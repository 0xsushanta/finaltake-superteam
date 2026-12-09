import { beforeEach, expect, test, vi } from "vitest";
import { editorProjectOwnerId } from "../lib/project-billing-access";

const { findVideo } = vi.hoisted(() => ({ findVideo: vi.fn() }));

vi.mock("@/lib/database", () => ({ prisma: { video: { findUnique: findVideo } } }));
vi.mock("@/lib/creator-billing", () => ({ creatorBilling: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

test("video deletion resolves the video's project owner", async () => {
  findVideo.mockResolvedValue({ project: { ownerId: "creator-1" } });

  const ownerId = await editorProjectOwnerId(
    new Request("https://example.test/api/videos/video-1", { method: "DELETE" }),
  );

  expect(ownerId).toBe("creator-1");
  expect(findVideo).toHaveBeenCalledWith({
    where: { id: "video-1" },
    select: { project: { select: { ownerId: true } } },
  });
});

test("missing video has no project owner", async () => {
  findVideo.mockResolvedValue(null);

  expect(
    await editorProjectOwnerId(
      new Request("https://example.test/api/videos/missing", { method: "DELETE" }),
    ),
  ).toBeNull();
});
