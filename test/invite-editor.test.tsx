import { render, screen, waitFor } from "@testing-library/react";
import { createAgent } from "@ui-sdk/react/agent";
import { beforeEach, expect, test, vi } from "vitest";
import InviteEditor from "../components/projects/InviteEditor";

const { createLink } = vi.hoisted(() => ({ createLink: vi.fn() }));
vi.mock("@/hooks/use-projects", () => ({
  useInviteEditor: () => ({ mutateAsync: createLink, isPending: false }),
}));

const agent = createAgent({ allow: () => true });

beforeEach(() => {
  createLink.mockReset();
  createLink.mockResolvedValue({ status: "pending", url: "https://finaltake.example/invite/token-1" });
});

test("creator can create and copy a named single-use invitation link", async () => {
  const copy = vi.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: copy } });
  render(<InviteEditor projectId="project-1" />);

  const initial = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  expect(initial.map((entry) => entry.label)).toContain("Create link");
  expect(screen.queryByRole("textbox", { name: /email/i })).toBeNull();

  expect((await agent.act({ steps: [{ ref: "Create link", action: "press" }] })).ok).toBe(true);
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Editor invitation link" })).toHaveProperty("value", "https://finaltake.example/invite/token-1"));
  expect(createLink).toHaveBeenCalledWith();

  const after = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  expect(after.map((entry) => entry.label)).toEqual(expect.arrayContaining(["Editor invitation link", "Copy link"]));
  expect((await agent.act({ steps: [{ ref: "Copy link", action: "press" }] })).ok).toBe(true);
  expect(copy).toHaveBeenCalledWith("https://finaltake.example/invite/token-1");
  expect(screen.getByRole("button", { name: "Copied" })).toBeTruthy();
});
