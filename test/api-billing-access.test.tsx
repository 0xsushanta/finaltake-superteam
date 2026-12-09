import { beforeEach, expect, test, vi } from "vitest";
import { getSessionOrError } from "../lib/api-auth";

const { session, creatorPaymentRequired, editorProjectOwnerId, projectOwnerHasAccess } = vi.hoisted(() => ({
  session: vi.fn(), creatorPaymentRequired: vi.fn(), editorProjectOwnerId: vi.fn(), projectOwnerHasAccess: vi.fn(),
}));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: session } } }));
vi.mock("@/lib/creator-billing", () => ({ creatorPaymentRequired }));
vi.mock("@/lib/project-billing-access", () => ({ editorProjectOwnerId, projectOwnerHasAccess }));

beforeEach(() => { vi.clearAllMocks(); creatorPaymentRequired.mockResolvedValue(null); editorProjectOwnerId.mockResolvedValue("owner-1"); projectOwnerHasAccess.mockResolvedValue(true); });

test("expired Creator cannot read project APIs but can reach billing", async () => {
  session.mockResolvedValue({ user: { id: "creator-1", role: "YOUTUBER" } });
  creatorPaymentRequired.mockResolvedValue(new Response("Payment needed", { status: 402 }));
  const project = await getSessionOrError(new Request("https://example.test/api/projects", { method: "GET" }));
  expect(project.error?.status).toBe(402);
  const billing = await getSessionOrError(new Request("https://example.test/api/billing/intents", { method: "GET" }));
  expect(billing.error).toBeNull();
});

test("editor cannot access an unpaid owner's project or video", async () => {
  session.mockResolvedValue({ user: { id: "editor-1", role: "EDITOR" } });
  projectOwnerHasAccess.mockResolvedValue(false);
  for (const path of ["/api/projects/project-1", "/api/videos/video-1/download", "/api/videos/video-1", "/api/upload/request"]) {
    const options = path.includes("upload")
      ? { method: "POST", body: JSON.stringify({ projectId: "project-1" }) }
      : path === "/api/videos/video-1"
        ? { method: "DELETE" }
        : undefined;
    const request = new Request(`https://example.test${path}`, options);
    expect((await getSessionOrError(request)).error?.status).toBe(402);
  }
});

test("paid project access is allowed", async () => {
  session.mockResolvedValue({ user: { id: "editor-1", role: "EDITOR" } });
  expect((await getSessionOrError(new Request("https://example.test/api/projects/project-1"))).error).toBeNull();
  expect((await getSessionOrError(new Request("https://example.test/api/videos/video-1", { method: "DELETE" }))).error).toBeNull();
});
