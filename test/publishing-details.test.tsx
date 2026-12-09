import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import PublishingDetails from "../components/projects/PublishingDetails";
import { PATCH } from "../app/api/projects/[id]/publishing-details/route";

const {
  refresh,
  getSessionOrError,
  transaction,
  lockProject,
  findProject,
  updateProject,
} = vi.hoisted(() => ({
  refresh: vi.fn(),
  getSessionOrError: vi.fn(),
  transaction: vi.fn(),
  lockProject: vi.fn(),
  findProject: vi.fn(),
  updateProject: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/components/video/ThumbnailUploader", () => ({
  default: () => null,
}));
vi.mock("@/lib/api-auth", () => ({ getSessionOrError }));
vi.mock("@/lib/database", () => ({
  prisma: { $transaction: transaction },
}));
vi.mock("@/lib/project-lock", () => ({ lockProject }));

const projectId = "f996e53f-ce8d-4f1d-9b04-e6364cb3c2de";
const agent = createAgent();

beforeEach(() => {
  vi.clearAllMocks();
  getSessionOrError.mockResolvedValue({
    session: { user: { id: "owner-1" } },
    error: null,
  });
  lockProject.mockResolvedValue({ status: "APPROVED" });
  findProject.mockResolvedValue({ ownerId: "owner-1", editorId: "editor-1" });
  updateProject.mockImplementation(async ({ data }) => ({
    publishCaption: data.publishCaption,
    publishDescription: data.publishDescription,
  }));
  transaction.mockImplementation((callback) =>
    callback({
      project: { findUnique: findProject, update: updateProject },
    }),
  );
});

function update(caption: string, description = "") {
  return PATCH(
    new Request(
      `http://localhost/api/projects/${projectId}/publishing-details`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caption, description }),
      },
    ),
    { params: Promise.resolve({ id: projectId }) },
  );
}

test("creator and editor can save separate YouTube metadata before publishing", async () => {
  const creatorResponse = await update("  Final cut  ", "YouTube copy");
  expect(creatorResponse.status).toBe(200);
  expect(updateProject).toHaveBeenCalledWith(
    expect.objectContaining({
      data: { publishCaption: "Final cut", publishDescription: "YouTube copy" },
    }),
  );

  getSessionOrError.mockResolvedValue({
    session: { user: { id: "editor-1" } },
    error: null,
  });
  const editorResponse = await update("Editor caption");
  expect(editorResponse.status).toBe(200);
  expect(updateProject).toHaveBeenLastCalledWith(
    expect.objectContaining({
      data: { publishCaption: "Editor caption", publishDescription: null },
    }),
  );
});

test("unrelated users and publishing projects cannot change metadata", async () => {
  getSessionOrError.mockResolvedValue({
    session: { user: { id: "other" } },
    error: null,
  });
  expect((await update("Caption")).status).toBe(404);
  expect(updateProject).not.toHaveBeenCalled();

  getSessionOrError.mockResolvedValue({
    session: { user: { id: "owner-1" } },
    error: null,
  });
  lockProject.mockResolvedValue({ status: "PUBLISHING" });
  expect((await update("Caption")).status).toBe(409);
  expect(updateProject).not.toHaveBeenCalled();
});

test("caption is required and YouTube limits are checked before saving", async () => {
  expect((await update(" ")).status).toBe(400);
  expect((await update("x".repeat(101))).status).toBe(400);
  expect((await update("Caption", "é".repeat(2501))).status).toBe(400);
  expect(updateProject).not.toHaveBeenCalled();
});

test("the section exposes named fields and saves their values", async () => {
  const fetchMock = vi.spyOn(globalThis, "fetch").mockResolvedValue(
    Response.json({
      publishCaption: "Video caption",
      publishDescription: "Video description",
    }),
  );
  try {
    render(
      <PublishingDetails
        projectId={projectId}
        caption={null}
        description={null}
        videoId={null}
        thumbnailKey={null}
        editable
      />,
    );
    const entries = agent
      .snapshot()
      .filter((entry) => !entry.offPage && entry.component !== "more");
    for (const entry of entries) expect(entry.label).toBeTruthy();
    expect(entries.map((entry) => entry.label)).toContain("Caption");
    expect(entries.map((entry) => entry.label)).toContain(
      "Description (optional)",
    );

    const result = await agent.act({
      steps: [
        { ref: "Caption", action: "setValue", args: ["Video caption"] },
        {
          ref: "Description (optional)",
          action: "setValue",
          args: ["Video description"],
        },
      ],
    });
    expect(result.ok, result.error?.message).toBe(true);
    await userEvent.click(screen.getByRole("button", { name: "Save details" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        `/api/projects/${projectId}/publishing-details`,
        expect.objectContaining({ method: "PATCH" }),
      ),
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Publishing details saved",
    );
  } finally {
    fetchMock.mockRestore();
  }
});
