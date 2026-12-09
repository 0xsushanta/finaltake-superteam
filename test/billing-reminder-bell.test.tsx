import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test } from "vitest";
import BillingReminderBell from "../components/billing/BillingReminderBell";

const now = Date.now();

test("reminder bell appears only in the final seven days", () => {
  const view = render(<BillingReminderBell accessUntil={new Date(now + 8 * 24 * 60 * 60 * 1000).toISOString()} initialNow={now} />);
  expect(screen.queryByRole("button", { name: "Renewal reminder" })).toBeNull();
  view.rerender(<BillingReminderBell accessUntil={new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString()} initialNow={now} />);
  expect(screen.getByRole("button", { name: "Renewal reminder" })).toBeTruthy();
  expect(createAgent().snapshot().some((entry) => entry.label === "Renewal reminder")).toBe(true);
});

test("bell opens an accessible renewal notice and billing link", async () => {
  const user = userEvent.setup();
  render(<BillingReminderBell accessUntil={new Date(now + 2 * 24 * 60 * 60 * 1000).toISOString()} initialNow={now} />);
  const bell = screen.getByRole("button", { name: "Renewal reminder" });
  bell.focus();
  await user.keyboard("{Enter}");
  expect(screen.getByRole("dialog", { name: "Creator access expires soon" })).toBeTruthy();
  expect(screen.getByRole("link", { name: "Buy another month" }).getAttribute("href")).toBe("/billing");
  await user.keyboard("{Escape}");
  expect(document.activeElement).toBe(bell);
});
