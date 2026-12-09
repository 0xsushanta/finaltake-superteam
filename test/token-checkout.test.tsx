import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createAgent } from "@ui-sdk/react/agent";
import { PublicKey } from "@solana/web3.js";
import { afterEach, expect, test, vi } from "vitest";
import TokenCheckout from "../components/billing/TokenCheckout";

const wallet = vi.hoisted(() => ({ publicKey: null as PublicKey | null, setVisible: vi.fn(), signTransaction: vi.fn(), signatureStatus: vi.fn(), canSign: true }));
vi.mock("@solana/wallet-adapter-react", () => {
  const connection = { getSignatureStatuses: wallet.signatureStatus };
  return { useConnection: () => ({ connection }), useWallet: () => ({ publicKey: wallet.publicKey, signTransaction: wallet.canSign ? wallet.signTransaction : undefined }) };
});
vi.mock("@solana/wallet-adapter-react-ui", () => ({ useWalletModal: () => ({ setVisible: wallet.setVisible }) }));

afterEach(() => { wallet.publicKey = null; wallet.canSign = true; vi.clearAllMocks(); vi.unstubAllGlobals(); window.localStorage.clear(); });

test("wallet token checkout offers an agent-visible connect action", async () => {
  render(<TokenCheckout />);
  expect(createAgent().snapshot().some((entry) => entry.label === "Connect wallet to see tokens")).toBe(true);
  await userEvent.click(screen.getByRole("button", { name: "Connect wallet to see tokens" }));
  expect(wallet.setVisible).toHaveBeenCalledWith(true);
});

test("discovered ineligible token shows its mint and reason without a payment action", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ tokens: [{ mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", amount: "5000000", decimals: 6, name: "Example", symbol: "EX", image: null, usdValue: "5.00", liquidityUsd: "100", volume24hUsd: "50", change24h: "1", organicScore: 10, verified: false, eligible: false, reasons: ["Liquidity is below $25,000"] }] }) }));
  render(<TokenCheckout />);
  await waitFor(() => expect(screen.getByText(/Liquidity is below \$25,000/)).toBeTruthy());
  expect(screen.getByText("4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU")).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Check EX route/ })).toBeNull();
});

test("discovery failure shows the service error without claiming the wallet is empty", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, json: async () => ({ error: "Mainnet RPC is busy" }) }));
  render(<TokenCheckout />);
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("Mainnet RPC is busy"));
  expect(screen.queryByText(/No SPL tokens with a balance/)).toBeNull();
  expect(createAgent().snapshot().some((entry) => entry.label === "Refresh balances")).toBe(true);
});

test("empty wallet offers native SOL without inventing token choices", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ solLamports: "0", tokens: [] }) }));
  render(<TokenCheckout />);
  await waitFor(() => expect(screen.getByText(/No SPL tokens with a balance/)).toBeTruthy());
});

test("receiving wallet is told to connect a different payer", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ solLamports: "0", paymentRecipient: wallet.publicKey!.toBase58(), tokens: [] }) }));
  render(<TokenCheckout />);
  await waitFor(() => expect(screen.getByText("This is the payment receiving wallet. Connect a different wallet to pay.")).toBeTruthy());
  expect(screen.queryByText(/No SPL tokens with a balance/)).toBeNull();
});

test("token checkout opens a failure popup when the wallet cannot sign", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  wallet.canSign = false;
  const token = { mint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU", amount: "10000000", decimals: 6, name: "Example", symbol: "EX", image: null, usdValue: "10.00", liquidityUsd: "100000", volume24hUsd: "10000", change24h: "1", organicScore: 80, verified: true, eligible: true, reasons: [] };
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve({ ok: true, json: async () => url.includes("wallet-tokens") ? { solLamports: "5000000", tokens: [token] } : url.endsWith("/build") ? { transaction: "", expiresAt: new Date(Date.now() + 45_000).toISOString(), sourceAmount: "5000000", recipient: "recipient", feeLamports: "5000", slippageBps: 100, priceImpactPct: "0" } : { id: "invoice-1", amount: "0.025" } })));
  render(<TokenCheckout />);
  await userEvent.click(await screen.findByRole("button", { name: "Check EX route" }));
  await userEvent.click(await screen.findByRole("button", { name: "Sign and pay on mainnet" }));
  expect(await screen.findByRole("dialog", { name: "Payment did not go through" })).toBeTruthy();
  expect(screen.getByText("This wallet cannot sign the payment transaction.")).toBeTruthy();
  expect(createAgent().snapshot().some((entry) => entry.label === "Payment did not go through")).toBe(true);
});

test("recovered finalized token payment opens the success popup", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  window.localStorage.setItem(`billing-mainnet:${wallet.publicKey.toBase58()}`, "invoice-1");
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve({ ok: true, json: async () => url.endsWith("/confirm") ? { paid: true } : { solLamports: "0", tokens: [] } })));
  render(<TokenCheckout />);
  expect(await screen.findByRole("dialog", { name: "Payment confirmed" })).toBeTruthy();
  expect(screen.getByText(/payment is finalized on Solana mainnet/)).toBeTruthy();
  expect(window.localStorage.getItem(`billing-mainnet:${wallet.publicKey.toBase58()}`)).toBeNull();
});

test("failed on-chain token transaction opens a failure popup", async () => {
  wallet.publicKey = new PublicKey("2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8");
  window.localStorage.setItem(`billing-mainnet:${wallet.publicKey.toBase58()}`, "invoice-1");
  window.localStorage.setItem("billing-mainnet-signature:invoice-1", "signature");
  wallet.signatureStatus.mockResolvedValue({ value: [{ err: { InstructionError: [0, "Custom"] } }] });
  vi.stubGlobal("fetch", vi.fn().mockImplementation((url: string) => Promise.resolve({ ok: true, json: async () => url.endsWith("/confirm") ? { paid: false } : { solLamports: "0", tokens: [] } })));
  render(<TokenCheckout />);
  expect(await screen.findByRole("dialog", { name: "Payment did not go through" })).toBeTruthy();
  expect(screen.getByText(/transaction failed on Solana mainnet/)).toBeTruthy();
  expect(window.localStorage.getItem("billing-mainnet-signature:invoice-1")).toBeNull();
});
