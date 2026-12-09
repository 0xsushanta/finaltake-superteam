"use client";

import type { ReactNode } from "react";
import { ConnectionProvider, WalletProvider } from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { clusterApiUrl } from "@solana/web3.js";
import { isWalletRejection } from "@/lib/wallet-errors";

export default function SolanaWalletProvider({ children, network = "devnet" }: { children: ReactNode; network?: "devnet" | "mainnet" }) {
  return (
    <ConnectionProvider endpoint={clusterApiUrl(network === "mainnet" ? "mainnet-beta" : "devnet")}>
      <WalletProvider wallets={[]} autoConnect onError={(error) => {
        if (!isWalletRejection(error)) console.error(error);
      }}>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );
}
