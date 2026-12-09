import { beforeEach, expect, test, vi } from "vitest";
import { POST } from "../app/api/upload/confirm/route";

const {
  findUploadSession,
  updateUploadSession,
  findProject,
  updateProject,
  findVideo,
  createVideo,
  transaction,
  lockProject,
  verifyUploadedObject,
} = vi.hoisted(() => ({
  findUploadSession: vi.fn(),
  updateUploadSession: vi.fn(),
  findProject: vi.fn(),
  updateProject: vi.fn(),
  findVideo: vi.fn(),
  createVideo: vi.fn(),
  transaction: vi.fn(),
  lockProject: vi.fn(),
  verifyUploadedObject: vi.fn(),
}));

vi.mock("@/lib/database", () => ({
  Prisma: { PrismaClientKnownRequestError: class extends Error {} },
  prisma: {
    uploadSession: { findUnique: findUploadSession, update: updateUploadSession },
    project: { findUnique: findProject, updateMany: updateProject },
    video: { findUnique: findVideo },
    $transaction: transaction,
  },
}));
vi.mock("@/lib/api-auth", () => ({
  getSessionOrError: async () => ({
    session: { user: { id: "owner-1", role: "YOUTUBER" } },
    error: null,
  }),
}));
vi.mock("@/lib/rate-limit", () => ({
  getClientIp: () => "127.0.0.1",
  rateLimit: async () => ({ success: true }),
  rateLimitResponse: vi.fn(),
}));
vi.mock("@/lib/api-response", () => ({
  readJsonBody: (request: Request) => request.json(),
  serializeVideo: (video: { id: string }) => ({ id: video.id }),
  apiError: (status: number, error: string) => Response.json({ error }, { status }),
}));
vi.mock("@/lib/storage", () => ({
  getObjectMetadata: async () => ({ size: 100 }),
  deleteObjectQuietly: vi.fn(),
}));
vi.mock("@/lib/object-keys", () => ({
  VIDEO_BUCKET: "assets",
  isVideoObjectKeyForProject: () => true,
}));
vi.mock("@/lib/upload-verify", () => ({ verifyUploadedObject }));
vi.mock("@/lib/cache", () => ({ invalidateProjectCache: vi.fn() }));
vi.mock("@/lib/project-lock", () => ({ lockProject }));

const projectId = "f996e53f-ce8d-4f1d-9b04-e6364cb3c2de";
const uploadSessionId = "10cd5a08-e02b-4f1b-a08b-5e70db2a215c";
const body = {
  projectId,
  uploadSessionId,
  objectKey: `raw/${projectId}/clip.mp4`,
  type: "RAW",
  fileName: "clip.mp4",
  fileSize: 100,
  mimeType: "video/mp4",
};

beforeEach(() => {
  vi.clearAllMocks();
  findUploadSession.mockResolvedValue({
    id: uploadSessionId,
    kind: "VIDEO",
    status: "PENDING",
    projectId,
    userId: "owner-1",
    videoType: "RAW",
    bucketName: "assets",
    objectKey: body.objectKey,
    fileName: body.fileName,
    fileSize: BigInt(body.fileSize),
    mimeType: body.mimeType,
    expiresAt: new Date(Date.now() + 60_000),
  });
  findProject.mockResolvedValue({ id: projectId, ownerId: "owner-1", editorId: null, status: "DRAFT" });
  findVideo.mockResolvedValue(null);
  createVideo.mockResolvedValue({ id: "video-1" });
  verifyUploadedObject.mockReturnValue({ ok: true });
  lockProject.mockResolvedValue({ id: projectId, status: "DRAFT" });
  transaction.mockImplementation((callback) =>
    callback({
      video: { create: createVideo },
      uploadSession: { update: updateUploadSession },
      project: { updateMany: updateProject },
    }),
  );
});

function confirm() {
  return POST(new Request("http://localhost:3000/api/upload/confirm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  }));
}

test("confirming a source clip starts a draft project", async () => {
  const response = await confirm();
  expect(response.status).toBe(201);
  expect(createVideo).toHaveBeenCalledOnce();
  expect(updateProject).toHaveBeenCalledWith({
    where: { id: projectId, status: "DRAFT" },
    data: { status: "IN_PROGRESS" },
  });
});

test("retrying an existing source clip brings an old draft into progress", async () => {
  findVideo.mockResolvedValueOnce({ id: "video-1" });
  const response = await confirm();
  expect(response.status).toBe(200);
  expect(createVideo).not.toHaveBeenCalled();
  expect(updateProject).toHaveBeenCalledWith({
    where: { id: projectId, status: "DRAFT" },
    data: { status: "IN_PROGRESS" },
  });
});

test("a rejected source clip leaves the project in draft", async () => {
  verifyUploadedObject.mockReturnValueOnce({
    ok: false,
    status: 422,
    error: "Uploaded video is invalid",
  });
  const response = await confirm();
  expect(response.status).toBe(422);
  expect(transaction).not.toHaveBeenCalled();
  expect(updateProject).not.toHaveBeenCalled();
});
