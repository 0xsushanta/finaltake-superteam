import { render } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import { clusterApiUrl } from "@solana/web3.js";
import SolanaWalletProvider from "../components/billing/SolanaWalletProvider";

const provider = vi.hoisted(() => ({ onError: null as null | ((error: Error) => void), endpoint: "" }));

vi.mock("@solana/wallet-adapter-react", () => ({
  ConnectionProvider: ({ children, endpoint }: { children: React.ReactNode; endpoint: string }) => { provider.endpoint = endpoint; return <>{children}</>; },
  WalletProvider: ({ children, onError }: { children: React.ReactNode; onError: (error: Error) => void }) => {
    provider.onError = onError;
    return <>{children}</>;
  },
}));
vi.mock("@solana/wallet-adapter-react-ui", () => ({ WalletModalProvider: ({ children }: { children: React.ReactNode }) => <>{children}</> }));

afterEach(() => { provider.onError = null; provider.endpoint = ""; vi.restoreAllMocks(); });

test("wallet provider does not log declined approvals as application errors", () => {
  const logged = vi.spyOn(console, "error").mockImplementation(() => {});
  render(<SolanaWalletProvider><span>Checkout</span></SolanaWalletProvider>);

  provider.onError?.(new Error("User rejected the request."));
  provider.onError?.(Object.assign(new Error("Wallet request failed"), { error: { code: 4001 } }));
  expect(logged).not.toHaveBeenCalled();

  const rpcError = new Error("RPC unavailable");
  provider.onError?.(rpcError);
  expect(logged).toHaveBeenCalledWith(rpcError);
});

test("wallet provider follows the selected payment network", () => {
  const view = render(<SolanaWalletProvider network="devnet"><span>Checkout</span></SolanaWalletProvider>);
  expect(provider.endpoint).toBe(clusterApiUrl("devnet"));
  view.rerender(<SolanaWalletProvider network="mainnet"><span>Checkout</span></SolanaWalletProvider>);
  expect(provider.endpoint).toBe(clusterApiUrl("mainnet-beta"));
});
