import { render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { expect, test, vi } from "vitest";
import BillingWalletButton from "../components/billing/BillingWalletButton";

vi.mock("@solana/wallet-adapter-react-ui", () => ({
  WalletMultiButton: () => <button type="button" className="wallet-adapter-button wallet-adapter-button-trigger">Connect wallet</button>,
}));

test("server render uses a stable wallet placeholder", () => {
  const html = renderToString(<BillingWalletButton />);
  expect(html).toContain("Select Wallet");
  expect(html).not.toContain("Connect wallet");
});

test("wallet trigger replaces the placeholder after mount", () => {
  render(<BillingWalletButton />);
  expect(screen.getByRole("button", { name: "Connect wallet" }).closest(".finaltake-wallet-control")).toBeTruthy();
});
