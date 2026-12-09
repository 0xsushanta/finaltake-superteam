"use client";

import { useEffect, useState } from "react";
import { Select, SelectContent, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@ui-sdk/react/select";
import BillingCheckout from "@/components/billing/BillingCheckout";
import BillingWalletButton from "@/components/billing/BillingWalletButton";
import SolanaWalletProvider from "@/components/billing/SolanaWalletProvider";
import TokenCheckout from "@/components/billing/TokenCheckout";
import { formatBillingDate, renewalStartsAt } from "@/lib/billing-renewal";
import { useBillingClock } from "@/components/billing/useBillingClock";

type Network = "devnet" | "mainnet";
const STORAGE_KEY = "billing-network";

export default function BillingNetworkCheckout({ accessUntil, paidAt, trialEnd, initialNow }: { accessUntil: string; paidAt: string | null; trialEnd: string; initialNow: number }) {
  const [network, setNetwork] = useState<Network>("devnet");
  const now = useBillingClock(accessUntil, initialNow);
  const active = now < new Date(accessUntil).getTime();
  const renewalOpen = paidAt !== null && now >= renewalStartsAt(accessUntil);
  const showCheckout = paidAt === null || renewalOpen;
  const description = paidAt === null
    ? "Five days free, then a manual $5 payment for each month. Choose a network to see its payment options."
    : !renewalOpen
      ? "Payments renew manually. You can buy another month in the final seven days."
      : active
        ? "Your access expires soon. Choose a network to buy another month."
        : "Your access has expired. Choose a network to buy another month.";

  useEffect(() => {
    try {
      if (window.localStorage.getItem(STORAGE_KEY) === "mainnet") setNetwork("mainnet");
    } catch {}
  }, []);

  function selectNetwork(value: string | null) {
    if (value !== "devnet" && value !== "mainnet") return;
    setNetwork(value);
    try { window.localStorage.setItem(STORAGE_KEY, value); } catch {}
  }

  return <SolanaWalletProvider key={network} network={network}>
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4 sm:flex-nowrap">
        <div className="min-w-0 flex-1">
          <h1 className="font-display text-3xl font-semibold text-ink">Creator billing</h1>
          <p className="mt-2 max-w-lg text-sm text-soft-ink">{description}</p>
        </div>
        {showCheckout && <div className="billing-header-controls flex flex-wrap items-center gap-2">
          <Select items={[{ value: "devnet", label: "Devnet" }, { value: "mainnet", label: "Mainnet" }]} value={network} onValueChange={selectNetwork}>
            <SelectLabel className="sr-only">Payment network</SelectLabel>
            <SelectTrigger className="billing-network-trigger"><SelectValue /></SelectTrigger>
            <SelectContent className="billing-network-menu" sideOffset={6} align="start">
              <SelectItem value="devnet">Devnet</SelectItem>
              <SelectItem value="mainnet">Mainnet</SelectItem>
            </SelectContent>
          </Select>
          <BillingWalletButton />
        </div>}
      </div>
      <div className="surface-card p-6">
        <p className="text-sm text-muted-ink">Current access</p>
        <p className="mt-1 text-lg font-semibold text-ink">{active ? paidAt ? "Active" : "Trial active" : "Payment needed"}</p>
        {paidAt ? <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-muted-ink">Paid on</dt><dd className="mt-1 text-ink">{formatBillingDate(paidAt)}</dd></div>
          <div><dt className="text-muted-ink">Access expires</dt><dd className="mt-1 text-ink">{formatBillingDate(accessUntil)}</dd></div>
        </dl> : <p className="mt-1 text-sm text-soft-ink">{active ? `Trial ends ${formatBillingDate(trialEnd)}` : `Trial ended ${formatBillingDate(trialEnd)}`}</p>}
      </div>
      {showCheckout && (network === "devnet" ? <BillingCheckout /> : <div className="space-y-5"><BillingCheckout network="mainnet" /><TokenCheckout /></div>)}
    </div>
  </SolanaWalletProvider>;
}
