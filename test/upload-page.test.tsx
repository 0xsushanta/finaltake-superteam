import { render, screen } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import UploadPage from "../app/(app)/projects/[id]/upload/page";

const { getSession, findProject } = vi.hoisted(() => ({
  getSession: vi.fn(),
  findProject: vi.fn(),
}));

vi.mock("@/lib/auth", () => ({ auth: { api: { getSession } } }));
vi.mock("@/lib/database", () => ({
  prisma: { project: { findUnique: findProject } },
}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/components/video/VideoUploader", () => ({
  default: () => <div>Video upload form</div>,
}));

const project = {
  id: "project-1",
  title: "Demo shorts",
  ownerId: "creator-1",
  editorId: "editor-1",
  status: "IN_PROGRESS",
};

beforeEach(() => {
  getSession.mockResolvedValue({ user: { id: "editor-1", role: "EDITOR" } });
  findProject.mockResolvedValue(project);
});

test("editor can open the upload form while editing", async () => {
  render(await UploadPage({ params: Promise.resolve({ id: project.id }) }));

  expect(
    screen.getByRole("heading", { name: "Upload an editor cut" }),
  ).toBeTruthy();
  expect(screen.getByText("Video upload form")).toBeTruthy();
});

test("an uploaded cut awaiting review appears as submitted on a later visit", async () => {
  findProject.mockResolvedValue({ ...project, status: "IN_REVIEW" });
  const agent = createAgent();

  render(await UploadPage({ params: Promise.resolve({ id: project.id }) }));

  expect(
    screen.getByRole("heading", { name: "Cut awaiting review" }),
  ).toBeTruthy();
  expect(screen.getByRole("status").textContent).toContain("Cut submitted");
  expect(screen.queryByText("Uploads are not available")).toBeNull();
  expect(screen.queryByText("Video upload form")).toBeNull();
  expect(screen.getAllByRole("link", { name: "Back to project" })).toHaveLength(
    2,
  );

  for (const entry of agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more")) {
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  }
});
