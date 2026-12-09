import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import DashboardPage from "../app/(app)/dashboard/page";

const { getSession, findMany } = vi.hoisted(() => ({
  getSession: vi.fn(),
  findMany: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/creator-billing", () => ({ creatorBilling: async () => ({ active: true, accessUntil: new Date("2026-12-05T00:00:00Z") }) }));
vi.mock("@/lib/database", () => ({ prisma: { project: { findMany } } }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/components/projects/ProjectList", () => ({
  default: () => <div>Project list</div>,
}));

beforeEach(() => {
  getSession.mockReset();
  findMany.mockReset();
  findMany.mockResolvedValue([]);
});

test("creator empty state has one path to create a project", async () => {
  getSession.mockResolvedValue({ user: { id: "creator-1", role: "YOUTUBER" } });
  render(await DashboardPage());

  expect(screen.getByRole("heading", { name: "No projects yet" })).toBeTruthy();
  expect(screen.getByText("Create a project to share footage and work with an editor.")).toBeTruthy();
  const actions = screen.getAllByRole("link", { name: /(?:New|Create) project/ });
  expect(actions).toHaveLength(1);
  expect(actions[0].getAttribute("href")).toBe("/projects/new");
});

test("editor empty state waits for an invitation", async () => {
  getSession.mockResolvedValue({ user: { id: "editor-1", role: "EDITOR" } });
  render(await DashboardPage());

  expect(screen.getByText("A project will appear here when a creator invites you.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: /(?:New|Create) project/ })).toBeNull();
  expect(screen.queryByRole("link", { name: /(?:Manage billing|Pay for access)/ })).toBeNull();
});

test("creator with projects gets the header action", async () => {
  getSession.mockResolvedValue({ user: { id: "creator-1", role: "YOUTUBER" } });
  findMany.mockResolvedValue([
    { id: "project-1", deadline: null, updatedAt: new Date("2026-11-23T00:00:00Z") },
  ]);
  render(await DashboardPage());

  expect(screen.getByRole("link", { name: "New project" }).getAttribute("href")).toBe("/projects/new");
  expect(screen.queryByRole("heading", { name: "No projects yet" })).toBeNull();
});
