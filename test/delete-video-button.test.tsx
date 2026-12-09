import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import DeleteVideoButton from "../components/video/DeleteVideoButton";

const { refresh } = vi.hoisted(() => ({ refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({ ok: true, json: async () => ({ deleted: true }) }),
  );
});

test("delete button asks for confirmation and removes the selected video", async () => {
  const agent = createAgent();
  render(<DeleteVideoButton videoId="video-1" fileName="first-cut.mp4" />);

  expect(
    agent.snapshot().some((entry) => entry.label === "Delete first-cut.mp4"),
  ).toBe(true);
  await userEvent.click(
    screen.getByRole("button", { name: "Delete first-cut.mp4" }),
  );
  expect(
    screen.getByRole("alertdialog", { name: "Delete first-cut.mp4?" }),
  ).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
  expect(fetch).not.toHaveBeenCalled();

  await userEvent.click(
    screen.getByRole("button", { name: "Delete first-cut.mp4" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Delete video" }));
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith("/api/videos/video-1", {
      method: "DELETE",
    }),
  );
  expect(refresh).toHaveBeenCalledOnce();
});

test("failed deletion keeps the dialog open with an error", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: false,
      json: async () => ({
        error: "Video cannot be deleted after publishing starts",
      }),
    }),
  );
  render(<DeleteVideoButton videoId="video-1" fileName="first-cut.mp4" />);

  await userEvent.click(
    screen.getByRole("button", { name: "Delete first-cut.mp4" }),
  );
  await userEvent.click(screen.getByRole("button", { name: "Delete video" }));
  await waitFor(() =>
    expect(screen.getByRole("alert").textContent).toContain(
      "Video cannot be deleted",
    ),
  );
  expect(screen.getByRole("alertdialog")).toBeTruthy();
  expect(refresh).not.toHaveBeenCalled();
});
