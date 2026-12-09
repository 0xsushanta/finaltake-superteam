import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import NewProjectPage from "../app/(app)/projects/new/page";

const { createProject, push } = vi.hoisted(() => ({
  createProject: vi.fn(async () => ({ id: "project-1" })),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../hooks/use-projects", () => ({
  useCreateProject: () => ({ mutateAsync: createProject, isPending: false }),
}));

const agent = createAgent();

test("project creation exposes named fields and submits their values", async () => {
  render(<NewProjectPage />);

  const visible = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible)
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  expect(visible.some((entry) => entry.label === "Project title")).toBe(true);

  await userEvent.click(screen.getByRole("button", { name: "Create project" }));
  expect(createProject).not.toHaveBeenCalled();

  const result = await agent.act({
    steps: [
      { ref: "Project title", action: "setValue", args: ["Episode 08"] },
      {
        ref: "Description",
        action: "setValue",
        args: ["Use the opening interview first."],
      },
    ],
  });
  expect(result.ok, result.error?.message).toBe(true);

  await userEvent.click(screen.getByRole("button", { name: "Create project" }));
  await waitFor(() =>
    expect(createProject).toHaveBeenCalledWith({
      title: "Episode 08",
      description: "Use the opening interview first.",
      deadline: undefined,
    }),
  );
  expect(push).toHaveBeenCalledWith("/projects/project-1");
});
