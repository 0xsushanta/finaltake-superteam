import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import BillingPage from "../app/(app)/billing/page";

vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("next/navigation", () => ({ redirect: (path: string) => { throw new Error(`Unexpected redirect to ${path}`); } }));
vi.mock("@/lib/auth", () => ({ auth: { api: { getSession: async () => ({ user: { id: "creator-1", role: "YOUTUBER" } }) } } }));
vi.mock("@/lib/creator-billing", () => ({ creatorBilling: async () => ({ active: false, accessUntil: new Date("2026-11-01T00:00:00Z"), trialEnd: new Date("2026-11-01T00:00:00Z"), paidAt: null }) }));
vi.mock("@/components/billing/SolanaWalletProvider", () => ({ default: ({ children }: { children: React.ReactNode }) => <>{children}</> }));
vi.mock("@/components/billing/BillingWalletButton", () => ({ default: () => <button type="button">Connect wallet</button> }));
vi.mock("@/components/billing/BillingCheckout", () => ({ default: () => <section aria-label="Checkout" /> }));

test("wallet control sits beside the billing heading above access and checkout", async () => {
  render(await BillingPage());
  const heading = screen.getByRole("heading", { name: "Creator billing" });
  const wallet = screen.getByRole("button", { name: "Connect wallet" });
  const checkout = screen.getByRole("region", { name: "Checkout" });

  expect(heading.parentElement?.parentElement?.contains(wallet)).toBe(true);
  expect(wallet.compareDocumentPosition(checkout) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  expect(checkout.contains(wallet)).toBe(false);
});
