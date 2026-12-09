import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { PublicKey } from "@solana/web3.js";
import { afterEach, expect, test, vi } from "vitest";
import BillingCheckout from "../components/billing/BillingCheckout";

const wallet = vi.hoisted(() => ({ publicKey: null as PublicKey | null, sendTransaction: vi.fn(), createTransfer: vi.fn(), setVisible: vi.fn(), simulate: vi.fn(), fee: vi.fn(), balance: vi.fn(), signatureStatus: vi.fn() }));
const recipient = "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8";
const reference = "4wBqpZM9xaShe6rZp3YpZKDLCM4Cvn5zHMYc4LqPy6yR";
const intent = () => ({ id: "invoice-1", token: "SOL", amount: "0.025", recipient, reference, expiresAt: new Date(Date.now() + 15 * 60_000).toISOString() });

vi.mock("@solana/wallet-adapter-react", () => {
  const connection = { simulateTransaction: wallet.simulate, getFeeForMessage: wallet.fee, getBalance: wallet.balance, getSignatureStatuses: wallet.signatureStatus };
  return { useConnection: () => ({ connection }), useWallet: () => ({ publicKey: wallet.publicKey, sendTransaction: wallet.sendTransaction }) };
});
vi.mock("@solana/wallet-adapter-react-ui", () => ({ useWalletModal: () => ({ setVisible: wallet.setVisible }) }));
vi.mock("@solana/pay", async (original) => ({ ...await original<typeof import("@solana/pay")>(), createTransfer: wallet.createTransfer }));

afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); wallet.signatureStatus.mockReset(); wallet.publicKey = null; window.localStorage.clear(); });

test("one payment button opens the wallet picker when disconnected", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ intent: null }) }));
  render(<BillingCheckout />);
  expect(screen.getAllByRole("button")).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  expect(wallet.setVisible).toHaveBeenCalledWith(true);
  expect(fetch).not.toHaveBeenCalledWith("/api/billing/intents", expect.objectContaining({ method: "POST" }));
});

test("connected wallet gets one SOL quote and requests approval", async () => {
  wallet.publicKey = new PublicKey(recipient);
  wallet.createTransfer.mockResolvedValue({ marker: "transaction" });
  wallet.sendTransaction.mockResolvedValue("signature");
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, options?: RequestInit) => {
    if (url === "/api/billing/intents" && options?.method === "POST") return Promise.resolve({ ok: true, json: async () => intent() });
    if (url.endsWith("/confirm")) return Promise.resolve({ ok: true, json: async () => ({ paid: false }) });
    return Promise.resolve({ ok: true, json: async () => ({ intent: null }) });
  }));
  render(<BillingCheckout />);
  const agent = createAgent();
  expect(agent.snapshot().find((entry) => entry.label === "Pay $5 in SOL")).toBeTruthy();
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  await waitFor(() => expect(wallet.sendTransaction).toHaveBeenCalledTimes(1));
  expect(wallet.createTransfer).toHaveBeenCalledWith(expect.anything(), wallet.publicKey, expect.objectContaining({ recipient: new PublicKey(recipient), amount: expect.anything(), reference: new PublicKey(reference) }));
  expect(screen.getByRole("button", { name: "Check payment" })).toBeTruthy();
});

test("old token request stays out of the SOL checkout", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ intent: { ...intent(), token: "USDC", amount: "5" } }) }));
  render(<BillingCheckout />);
  expect(screen.queryByText(/USDC/)).toBeNull();
  expect(screen.getByRole("button", { name: "Pay $5 in SOL" })).toBeTruthy();
});

test("rejected wallet approval can retry the existing SOL request", async () => {
  wallet.publicKey = new PublicKey(recipient);
  wallet.createTransfer.mockResolvedValue({ marker: "transaction" });
  wallet.sendTransaction.mockRejectedValueOnce(new Error("User rejected the request.")).mockResolvedValueOnce("signature");
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, options?: RequestInit) => Promise.resolve({ ok: true, json: async () => options?.method === "POST" ? intent() : { intent: null } })));
  render(<BillingCheckout />);
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  expect(await screen.findByRole("dialog", { name: "Payment did not go through" })).toBeTruthy();
  expect(screen.getByText("Payment cancelled in your wallet. You can try again.")).toBeTruthy();
  expect(createAgent().snapshot().some((entry) => entry.label === "Payment did not go through")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  await waitFor(() => expect(wallet.sendTransaction).toHaveBeenCalledTimes(2));
  expect((fetch as ReturnType<typeof vi.fn>).mock.calls.filter(([url, options]) => url === "/api/billing/intents" && options?.method === "POST")).toHaveLength(1);
});

test("finalized SOL payment opens success popup before billing reload", async () => {
  wallet.publicKey = new PublicKey(recipient);
  wallet.createTransfer.mockResolvedValue({ marker: "transaction" });
  wallet.sendTransaction.mockResolvedValue("signature");
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, options?: RequestInit) => Promise.resolve({ ok: true, json: async () => url.endsWith("/confirm") ? { paid: true } : options?.method === "POST" ? intent() : { intent: null } })));
  render(<BillingCheckout />);
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  expect(await screen.findByRole("dialog", { name: "Payment confirmed" })).toBeTruthy();
  expect(screen.getByText(/payment is finalized on Solana devnet/)).toBeTruthy();
  expect(screen.getByRole("button", { name: "View billing" })).toBeTruthy();
});

test("failed on-chain SOL transaction opens a failure popup", async () => {
  wallet.publicKey = new PublicKey(recipient);
  wallet.createTransfer.mockResolvedValue({ marker: "transaction" });
  wallet.sendTransaction.mockResolvedValue("signature");
  wallet.signatureStatus.mockResolvedValue({ value: [{ err: { InstructionError: [0, "Custom"] } }] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, options?: RequestInit) => Promise.resolve({ ok: true, json: async () => url.endsWith("/confirm") ? { paid: false } : options?.method === "POST" ? intent() : { intent: null } })));
  render(<BillingCheckout />);
  await userEvent.click(screen.getByRole("button", { name: "Pay $5 in SOL" }));
  expect(await screen.findByRole("dialog", { name: "Payment did not go through" })).toBeTruthy();
  expect(screen.getByText(/transaction failed on Solana devnet/)).toBeTruthy();
  expect(window.localStorage.getItem("billing-payment:invoice-1")).toBeNull();
});

test("mainnet native SOL is simulated and reviewed before wallet signing", async () => {
  wallet.publicKey = new PublicKey(recipient);
  wallet.createTransfer.mockResolvedValue({ compileMessage: () => ({ marker: "message" }) });
  wallet.simulate.mockResolvedValue({ value: { err: null } });
  wallet.fee.mockResolvedValue({ value: 5_000 });
  wallet.balance.mockResolvedValue(100_000_000);
  wallet.sendTransaction.mockImplementation(async () => {
    expect(window.localStorage.getItem("billing-sol-mainnet:invoice-1")).toBe("pending");
    return "signature";
  });
  const mainnetIntent = { ...intent(), network: "mainnet", payer: recipient, amountLamports: "25000000", sourceMint: null };
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string, options?: RequestInit) => Promise.resolve({ ok: true, json: async () => url.includes("/confirm") ? { paid: false } : options?.method === "POST" ? mainnetIntent : { intent: null } })));

  render(<BillingCheckout network="mainnet" />);
  await userEvent.click(screen.getByRole("button", { name: "Review native SOL payment" }));
  await waitFor(() => expect(wallet.simulate).toHaveBeenCalledTimes(1));
  expect(wallet.sendTransaction).not.toHaveBeenCalled();
  expect(screen.getByText(/Solana mainnet · 0.025 SOL/)).toBeTruthy();
  expect(screen.getByText(/Simulation succeeded/)).toBeTruthy();
  expect((fetch as ReturnType<typeof vi.fn>).mock.calls.some(([url, options]) => url === "/api/billing/intents" && options?.method === "POST" && JSON.parse(options.body as string).network === "mainnet")).toBe(true);

  await userEvent.click(screen.getByRole("button", { name: "Sign and pay $5 in SOL" }));
  await waitFor(() => expect(wallet.sendTransaction).toHaveBeenCalledTimes(1));
  expect(wallet.createTransfer).toHaveBeenCalledTimes(1);
  expect(window.localStorage.getItem("billing-sol-mainnet:invoice-1")).toBe("signature");
});
