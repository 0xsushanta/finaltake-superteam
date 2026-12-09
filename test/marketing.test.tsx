import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import FAQ from "../components/landing/FAQ";
import PricingPage from "../app/(marketing)/pricing/page";

vi.mock("../components/landing/icons", () => {
  const Glyph = () => <span aria-hidden="true" />;
  return {
    IconCheckFillDuo18: Glyph,
    IconChevronRightFillDuo18: Glyph,
    IconChevronDownFillDuo18: Glyph,
  };
});

const agent = createAgent();

test("pricing explains trial billing and distinguishes planned Team features", () => {
  render(<PricingPage />);
  expect(
    screen.getByRole("heading", { name: "One place for the whole video." }),
  ).toBeTruthy();
  expect(screen.getByText(/New payments use devnet SOL/)).toBeTruthy();
  expect(
    screen.getByRole("columnheader", { name: "Team, planned" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /Start a project/ }).getAttribute("href"),
  ).toBe("/signup");
});

test("pricing questions are named and open from the keyboard", async () => {
  render(<FAQ variant="pricing" />);
  const visible = agent
    .snapshot()
    .filter((entry) => !entry.offPage && entry.component !== "more");
  for (const entry of visible)
    expect(
      entry.label,
      `${entry.component} ${entry.ref} has no name`,
    ).toBeTruthy();
  expect(visible.some((entry) => entry.label === "Pricing questions")).toBe(
    true,
  );

  const billing = screen.getByRole("button", {
    name: "When do I pay?",
  });
  billing.focus();
  await userEvent.keyboard("{Enter}");
  expect(billing.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByText(/five-day trial/)).toBeTruthy();
});
