import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { afterEach, expect, test, vi } from "vitest";
import BillingNetworkCheckout from "../components/billing/BillingNetworkCheckout";

const state = vi.hoisted(() => ({ network: "" }));
vi.mock("../components/billing/SolanaWalletProvider", () => ({ default: ({ children, network }: { children: React.ReactNode; network: string }) => { state.network = network; return <>{children}</>; } }));
vi.mock("../components/billing/BillingWalletButton", () => ({ default: () => <span>Wallet control</span> }));
vi.mock("../components/billing/BillingCheckout", () => ({ default: ({ network }: { network?: string }) => <div>{network === "mainnet" ? "Mainnet SOL checkout" : "Devnet SOL checkout"}</div> }));
vi.mock("../components/billing/TokenCheckout", () => ({ default: () => <div>Mainnet token checkout</div> }));

afterEach(() => { window.localStorage.clear(); state.network = ""; });

const now = Date.now();
const trialProps = { accessUntil: new Date(now - 60_000).toISOString(), trialEnd: new Date(now - 60_000).toISOString(), paidAt: null, initialNow: now };

test("network control shows only the checkout for the chosen network", async () => {
  render(<BillingNetworkCheckout {...trialProps} />);
  expect(screen.getByText("Devnet SOL checkout")).toBeTruthy();
  expect(screen.queryByText("Mainnet token checkout")).toBeNull();
  expect(state.network).toBe("devnet");
  expect(createAgent().snapshot().some((entry) => entry.label === "Payment network")).toBe(true);
  expect(screen.getByRole("combobox", { name: "Payment network" }).closest(".billing-header-controls")?.contains(screen.getByText("Wallet control"))).toBe(true);

  await userEvent.click(screen.getByRole("combobox", { name: "Payment network" }));
  await userEvent.click(screen.getByRole("option", { name: "Mainnet", hidden: true }));
  expect(screen.getByText("Mainnet token checkout")).toBeTruthy();
  expect(screen.getByText("Mainnet SOL checkout")).toBeTruthy();
  expect(screen.queryByText("Devnet SOL checkout")).toBeNull();
  expect(state.network).toBe("mainnet");
  expect(window.localStorage.getItem("billing-network")).toBe("mainnet");

  await userEvent.click(screen.getByRole("combobox", { name: "Payment network" }));
  await userEvent.click(screen.getByRole("option", { name: "Devnet", hidden: true }));
  expect(screen.getByText("Devnet SOL checkout")).toBeTruthy();
  expect(screen.queryByText("Mainnet token checkout")).toBeNull();
  expect(screen.queryByText("Mainnet SOL checkout")).toBeNull();
});

test("saved mainnet choice restores the token checkout", async () => {
  window.localStorage.setItem("billing-network", "mainnet");
  render(<BillingNetworkCheckout {...trialProps} />);
  await waitFor(() => expect(screen.getByText("Mainnet token checkout")).toBeTruthy());
  expect(screen.getByText("Mainnet SOL checkout")).toBeTruthy();
  expect(state.network).toBe("mainnet");
  expect(screen.getByRole("combobox", { name: "Payment network" }).textContent).toContain("Mainnet");
});

test("an agent can find and change the payment network", async () => {
  const agent = createAgent();
  render(<BillingNetworkCheckout {...trialProps} accessUntil={new Date(now + 60_000).toISOString()} trialEnd={new Date(now + 60_000).toISOString()} />);
  const controls = agent.snapshot().filter((entry) => !entry.offPage && entry.component !== "more");
  expect(controls.every((entry) => Boolean(entry.label))).toBe(true);
  expect(controls.map((entry) => entry.label)).toContain("Payment network");

  const result = await agent.act({ steps: [{ ref: "Payment network", action: "setValue", args: ["Mainnet"] }] });
  expect(result.ok, result.error?.message).toBe(true);
  expect(screen.getByText("Mainnet token checkout")).toBeTruthy();
  expect(state.network).toBe("mainnet");
});

test("confirmed payment shows payment and expiry dates without checkout before the renewal window", () => {
  const paidAt = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const accessUntil = new Date(now + 15 * 24 * 60 * 60 * 1000).toISOString();
  render(<BillingNetworkCheckout accessUntil={accessUntil} paidAt={paidAt} trialEnd={trialProps.trialEnd} initialNow={now} />);
  expect(screen.getByText("Active")).toBeTruthy();
  expect(screen.getByText("Paid on")).toBeTruthy();
  expect(screen.getByText("Access expires")).toBeTruthy();
  expect(screen.queryByText("Devnet SOL checkout")).toBeNull();
  expect(screen.queryByRole("combobox", { name: "Payment network" })).toBeNull();
});

test("confirmed payment opens renewal checkout in the final seven days and after expiry", () => {
  const paidAt = new Date(now - 24 * 60 * 60 * 1000).toISOString();
  const view = render(<BillingNetworkCheckout accessUntil={new Date(now + 7 * 24 * 60 * 60 * 1000).toISOString()} paidAt={paidAt} trialEnd={trialProps.trialEnd} initialNow={now} />);
  expect(screen.getByText("Devnet SOL checkout")).toBeTruthy();
  view.rerender(<BillingNetworkCheckout accessUntil={new Date(now - 60_000).toISOString()} paidAt={paidAt} trialEnd={trialProps.trialEnd} initialNow={now} />);
  expect(screen.getByText("Payment needed")).toBeTruthy();
  expect(screen.getByText("Devnet SOL checkout")).toBeTruthy();
  view.rerender(<BillingNetworkCheckout accessUntil={new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString()} paidAt={new Date(now).toISOString()} trialEnd={trialProps.trialEnd} initialNow={now} />);
  expect(screen.getByText("Active")).toBeTruthy();
  expect(screen.queryByText("Devnet SOL checkout")).toBeNull();
});
