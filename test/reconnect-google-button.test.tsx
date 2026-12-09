import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import ReconnectGoogleButton from "../components/auth/ReconnectGoogleButton";

const { linkSocial } = vi.hoisted(() => ({ linkSocial: vi.fn() }));
vi.mock("@/lib/auth-client", () => ({ authClient: { linkSocial } }));

test("reconnection asks Google for renewed consent", async () => {
  linkSocial.mockResolvedValue({ error: null });
  render(<ReconnectGoogleButton />);

  expect(
    createAgent()
      .snapshot()
      .some((entry) => entry.label === "Reconnect Google"),
  ).toBe(true);
  await userEvent.click(
    screen.getByRole("button", { name: "Reconnect Google" }),
  );

  await waitFor(() =>
    expect(linkSocial).toHaveBeenCalledWith({
      provider: "google",
      callbackURL: "/settings",
      errorCallbackURL: "/settings",
      additionalParams: { prompt: "select_account consent" },
    }),
  );
});
