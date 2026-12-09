import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import PublishButton from "../components/projects/PublishButton";

const { publishProject } = vi.hoisted(() => ({ publishProject: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/hooks/use-projects", () => ({
  usePublishProject: () => ({ mutateAsync: publishProject, isPending: false }),
}));

beforeEach(() => {
  vi.clearAllMocks();
  publishProject.mockResolvedValue({});
});

test("a failed project offers publishing again when Google is ready", () => {
  render(
    <PublishButton projectId="project-1" hasCaption hasGoogleAccess retry />,
  );
  expect(screen.getByRole("button", { name: "Retry publishing" })).toBeTruthy();
  expect(
    createAgent()
      .snapshot()
      .some((entry) => entry.label === "Retry publishing"),
  ).toBe(true);
});

test("a project without Google access points to reconnection", () => {
  render(
    <PublishButton
      projectId="project-1"
      hasCaption
      hasGoogleAccess={false}
      retry
    />,
  );
  expect(
    screen.getByRole("link", { name: "Reconnect Google" }).getAttribute("href"),
  ).toBe("/settings");
  expect(screen.queryByRole("button", { name: "Retry publishing" })).toBeNull();
});

test("public is selected by default and the creator can choose unlisted", async () => {
  render(
    <PublishButton
      projectId="project-1"
      hasCaption
      hasGoogleAccess
      retry={false}
    />,
  );
  const visibility = screen.getByRole("combobox", { name: "Visibility" });
  expect(visibility.textContent).toContain("Public");
  expect(
    createAgent()
      .snapshot()
      .some((entry) => entry.label === "Visibility"),
  ).toBe(true);

  await userEvent.click(
    screen.getByRole("button", { name: "Publish to YouTube" }),
  );
  await waitFor(() => expect(publishProject).toHaveBeenCalledWith("public"));

  await userEvent.click(visibility);
  await userEvent.click(screen.getByRole("option", { name: "Unlisted" }));
  await userEvent.click(
    screen.getByRole("button", { name: "Publish to YouTube" }),
  );

  await waitFor(() => expect(publishProject).toHaveBeenCalledWith("unlisted"));
});
