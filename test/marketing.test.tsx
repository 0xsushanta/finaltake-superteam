import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { expect, test, vi } from "vitest";
import FAQ from "../components/landing/FAQ";
import Hero from "../components/landing/Hero";
import LandingPricing from "../components/landing/LandingPricing";
import PaymentStory from "../components/landing/PaymentStory";
import PricingPage from "../app/(marketing)/pricing/page";

vi.mock("../components/landing/icons", () => {
  const Glyph = () => <span aria-hidden="true" />;
  return {
    IconCheckFillDuo18: Glyph,
    IconChevronRightFillDuo18: Glyph,
    IconChevronDownFillDuo18: Glyph,
  };
});

vi.mock("../components/landing/ProductPreview", () => ({
  default: () => <div>Project preview</div>,
}));

const agent = createAgent();

test("pricing explains trial billing and distinguishes planned Team features", () => {
  render(<PricingPage />);
  expect(
    screen.getByRole("heading", { name: "One place for the whole video." }),
  ).toBeTruthy();
  expect(
    screen.getByText(/Mainnet accepts SOL or eligible wallet tokens/),
  ).toBeTruthy();
  expect(
    screen.getByRole("columnheader", { name: "Team, planned" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("link", { name: /Start a project/ }).getAttribute("href"),
  ).toBe("/signup");
});

test("landing payment story describes wallet approval and actual market services", () => {
  render(
    <>
      <PaymentStory />
      <LandingPricing />
    </>,
  );
  expect(
    screen.getByRole("heading", {
      name: "Your wallet signs. Solana confirms.",
    }),
  ).toBeTruthy();
  expect(screen.getByRole("heading", { name: "Powered by" })).toBeTruthy();
  expect(screen.getByText(/wallet signs the payment/)).toBeTruthy();
  expect(
    screen.getByText(
      /Access starts after Finaltake verifies the finalized transfer/,
    ),
  ).toBeTruthy();
  expect(screen.getByText(/eligible token in your wallet/)).toBeTruthy();
  expect(screen.getByText("SOL prices and token market data")).toBeTruthy();
  expect(
    screen.getByRole("img", { name: "Solana" }).getAttribute("src"),
  ).toContain("solana-lockup.png");
  expect(
    screen.getByRole("img", { name: "CoinGecko" }).getAttribute("src"),
  ).toContain("coingecko-lockup.png");
  expect(
    screen.getByRole("img", { name: "Jupiter" }).getAttribute("src"),
  ).toContain("jupiter-logo.svg");
  expect(screen.queryByRole("link", { name: "CoinGecko" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Jupiter" })).toBeNull();
  expect(
    screen
      .getByRole("link", { name: "See payment options" })
      .getAttribute("href"),
  ).toBe("/pricing");
  expect(
    screen.getByText(
      /Devnet SOL is available for testing and has no cash value/,
    ),
  ).toBeTruthy();
});

test("hero shows the product and integration strip without a billing card", () => {
  render(<Hero />);
  expect(
    screen.queryByRole("heading", { name: "Secure payments on Solana." }),
  ).toBeNull();
  expect(
    screen.queryByRole("link", { name: "See how payments work" }),
  ).toBeNull();
  expect(screen.getByText("Built with")).toBeTruthy();
  expect(
    screen.getByText("Solana", { selector: ".l-hero-platform-network" }),
  ).toBeTruthy();
  expect(
    screen.getByText("Solana", { selector: ".l-built-with-mark span" }),
  ).toBeTruthy();
  expect(
    screen.getByRole("img", { name: "CoinGecko" }).getAttribute("src"),
  ).toContain("coingecko-lockup.png");
  expect(
    screen.getByRole("img", { name: "Jupiter" }).getAttribute("src"),
  ).toContain("jupiter-logo.svg");
  expect(screen.queryByRole("link", { name: "Solana" })).toBeNull();
  expect(screen.queryByRole("link", { name: "CoinGecko" })).toBeNull();
  expect(screen.queryByRole("link", { name: "Jupiter" })).toBeNull();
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

test("landing payment checks are available from the keyboard", async () => {
  render(<FAQ />);
  const paymentChecks = screen.getByRole("button", {
    name: "How is a wallet payment checked?",
  });
  paymentChecks.focus();
  await userEvent.keyboard("{Enter}");
  expect(paymentChecks.getAttribute("aria-expanded")).toBe("true");
  expect(screen.getByText(/finalized Solana transfer/)).toBeTruthy();
});
