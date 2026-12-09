import { createHash } from "node:crypto";
import { APIError } from "better-auth/api";
import { beforeEach, expect, test, vi } from "vitest";
import {
  acceptProjectInvitation,
  projectInvitationError,
} from "../lib/project-invitations";
import { POST as createInvite } from "../app/api/projects/[id]/invite/route";
import InvitePage from "../app/invite/[token]/page";

const {
  create,
  findInvitation,
  updateInvitation,
  findProject,
  updateProject,
  findUser,
  getSessionOrError,
  rateLimit,
  projectOwnerHasAccess,
  getSession,
  redirect,
} = vi.hoisted(() => ({
  create: vi.fn(),
  findInvitation: vi.fn(),
  updateInvitation: vi.fn(),
  findProject: vi.fn(),
  updateProject: vi.fn(),
  findUser: vi.fn(),
  getSessionOrError: vi.fn(),
  rateLimit: vi.fn(),
  projectOwnerHasAccess: vi.fn(),
  getSession: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/database", () => ({
  prisma: {
    projectInvitation: { create, findUnique: findInvitation, updateMany: updateInvitation },
    project: { findUnique: findProject, updateMany: updateProject },
    user: { findUnique: findUser },
    $transaction: (callback: (transaction: unknown) => Promise<unknown>) =>
      callback({
        projectInvitation: { updateMany: updateInvitation },
        project: { updateMany: updateProject },
      }),
  },
}));
vi.mock("@/lib/api-auth", () => ({ getSessionOrError }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit, rateLimitResponse: vi.fn() }));
vi.mock("@/lib/project-billing-access", () => ({ projectOwnerHasAccess }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect, useRouter: () => ({ replace: vi.fn() }) }));

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const project = { id: "project-1", title: "First cut", editorId: null, status: "DRAFT" };
const invitation = {
  id: "invite-1",
  projectId: project.id,
  inviterId: "owner-1",
  invitedEmail: null,
  expiresAt: null,
  acceptedAt: null,
  project,
};

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("BETTER_AUTH_URL", "https://finaltake.example");
  getSessionOrError.mockResolvedValue({
    session: { user: { id: "owner-1", role: "YOUTUBER" } },
    error: null,
  });
  findProject.mockResolvedValue({ id: project.id, ownerId: "owner-1", editorId: null });
  create.mockResolvedValue({});
  rateLimit.mockResolvedValue({ success: true });
  projectOwnerHasAccess.mockResolvedValue(true);
  findInvitation.mockResolvedValue(invitation);
  updateInvitation.mockResolvedValue({ count: 1 });
  updateProject.mockResolvedValue({ count: 1 });
  getSession.mockReset();
  getSession.mockResolvedValue(null);
  redirect.mockImplementation(() => { throw new Error("NEXT_REDIRECT"); });
});

test("the owner creates a link without email, expiry, or immediate assignment", async () => {
  const response = await createInvite(
    new Request("https://finaltake.example/api/projects/project-1/invite", { method: "POST" }),
    { params: Promise.resolve({ id: project.id }) },
  );
  const body = await response.json();
  const token = new URL(body.url).pathname.split("/").at(-1)!;

  expect(response.status).toBe(201);
  expect(body.status).toBe("pending");
  expect(create).toHaveBeenCalledWith({
    data: { projectId: project.id, inviterId: "owner-1", tokenHash: tokenHash(token) },
  });
  expect(updateProject).not.toHaveBeenCalled();
  expect(findUser).not.toHaveBeenCalled();
});

test("only a project owner without an assigned editor can create a link", async () => {
  const request = new Request("https://finaltake.example/api/projects/project-1/invite", { method: "POST" });
  findProject.mockResolvedValueOnce({ ...project, ownerId: "another-owner" });
  expect((await createInvite(request, { params: Promise.resolve({ id: project.id }) })).status).toBe(403);
  findProject.mockResolvedValueOnce({ ...project, ownerId: "owner-1", editorId: "editor-1" });
  expect((await createInvite(request, { params: Promise.resolve({ id: project.id }) })).status).toBe(409);
  expect(create).not.toHaveBeenCalled();
});

test("a new link stays available without a time limit and becomes used after acceptance", async () => {
  expect(await projectInvitationError("token-1")).toBeNull();
  expect(await acceptProjectInvitation("token-1", "editor-1")).toEqual({ id: project.id, title: project.title });
  expect(updateInvitation).toHaveBeenCalledWith({
    where: { id: invitation.id, acceptedAt: null },
    data: { acceptedAt: expect.any(Date), acceptedById: "editor-1" },
  });
  expect(updateProject).toHaveBeenCalledWith({
    where: { id: project.id, editorId: null },
    data: { editorId: "editor-1", status: "IN_PROGRESS" },
  });
  expect(findUser).not.toHaveBeenCalled();

  findInvitation.mockResolvedValueOnce({ ...invitation, acceptedAt: new Date() });
  await expect(acceptProjectInvitation("token-1", "editor-2")).rejects.toThrow("already been used");
});

test("a competing acceptance cannot consume the same link", async () => {
  updateInvitation.mockResolvedValueOnce({ count: 0 });
  await expect(acceptProjectInvitation("token-1", "editor-2")).rejects.toThrow("already been used");
  expect(updateProject).not.toHaveBeenCalled();
});

test("legacy email invitations still require the matching account and respect expiry", async () => {
  findInvitation.mockResolvedValueOnce({ ...invitation, invitedEmail: "editor@example.com", expiresAt: new Date(Date.now() + 60_000) });
  findUser.mockResolvedValueOnce({ email: "wrong@example.com" });
  await expect(acceptProjectInvitation("token-1", "editor-1")).rejects.toThrow("email address that received");

  findInvitation.mockResolvedValueOnce({ ...invitation, expiresAt: new Date(Date.now() - 60_000) });
  expect(await projectInvitationError("token-1")).toMatch(/expired/);
});

test("invalid and already assigned invitations are unavailable", async () => {
  findInvitation.mockResolvedValueOnce(null);
  expect(await projectInvitationError("missing")).toMatch(/invalid/);
  findInvitation.mockResolvedValueOnce({ ...invitation, project: { ...project, editorId: "editor-1" } });
  expect(await projectInvitationError("token-1")).toMatch(/already been used/);
});

test("a valid shared link always opens editor signup", async () => {
  getSession.mockResolvedValue({ user: { id: "owner-1" } });
  await expect(InvitePage({
    params: Promise.resolve({ token: "token/1" }),
    searchParams: Promise.resolve({}),
  })).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/signup?invite=token%2F1");
  expect(getSession).not.toHaveBeenCalled();
});

test("a failed session lookup after Google sends visitors back to signup", async () => {
  getSession.mockRejectedValueOnce(
    new APIError("INTERNAL_SERVER_ERROR", {
      code: "FAILED_TO_GET_SESSION",
      message: "Failed to get session",
    }),
  );

  await expect(InvitePage({
    params: Promise.resolve({ token: "token-1" }),
    searchParams: Promise.resolve({ accept: "1" }),
  })).rejects.toThrow("NEXT_REDIRECT");
  expect(redirect).toHaveBeenCalledWith("/signup?invite=token-1");
});

test("returning from Google reaches invitation acceptance", async () => {
  getSession.mockResolvedValueOnce({ user: { id: "editor-1" } });
  const page = await InvitePage({
    params: Promise.resolve({ token: "token-1" }),
    searchParams: Promise.resolve({ accept: "1" }),
  });
  expect(page.props.initialError).toBeNull();
  expect(redirect).not.toHaveBeenCalled();
});

test("an already used link cannot send a visitor through signup", async () => {
  findInvitation.mockResolvedValueOnce({ ...invitation, acceptedAt: new Date() });
  const page = await InvitePage({
    params: Promise.resolve({ token: "token-1" }),
    searchParams: Promise.resolve({}),
  });
  expect(redirect).not.toHaveBeenCalled();
  expect(page.props.initialError).toMatch(/already been used/);
});
