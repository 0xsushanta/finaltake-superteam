"use client";

import { useEffect, useState } from "react";
import { WalletMultiButton } from "@solana/wallet-adapter-react-ui";

export default function BillingWalletButton() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  return (
    <div className="finaltake-wallet-control">
      {mounted ? <WalletMultiButton /> : <button type="button" className="wallet-adapter-button wallet-adapter-button-trigger" disabled>Select Wallet</button>}
    </div>
  );
}
