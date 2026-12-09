"use client";

import { useEffect, useState } from "react";
import { Button } from "@ui-sdk/react/button";

type Account = { token: "USDC" | "USDT"; mint: string; ata: string; ready: boolean };
type Status = { network: string; recipient: string; accounts: Account[]; setupUrl: string };
type Preview = { simulation: string; feeLamports: string; rentLamports: string };

function sol(lamports: string) { return (Number(lamports) / 1_000_000_000).toFixed(6); }

export default function RecipientSetup() {
  const [status, setStatus] = useState<Status | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function refresh() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/billing/recipient-accounts", { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not check receiving accounts");
      setStatus(data);
      if (data.accounts.every((account: Account) => account.ready)) setPreview(null);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not check receiving accounts"); }
    finally { setBusy(false); }
  }

  useEffect(() => { void refresh(); }, []);

  async function prepare() {
    if (!status) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/billing/recipient-setup", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: status.recipient }) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not simulate setup");
      setPreview(data);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Could not simulate setup"); }
    finally { setBusy(false); }
  }

  const ready = status?.accounts.every((account) => account.ready) ?? false;
  return <div className="surface-card mt-8 space-y-5 p-6">
    {status && <>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 break-all text-sm"><dt className="text-muted-ink">Network</dt><dd className="text-ink">Solana devnet</dd><dt className="text-muted-ink">Wallet and fee payer</dt><dd className="text-ink">{status.recipient}</dd></dl>
      <div className="space-y-4 border-t border-stroke pt-4">
        {status.accounts.map((account) => <div key={account.token} className="text-sm"><div className="flex items-center justify-between gap-3"><p className="font-semibold text-ink">{account.token === "USDT" ? "Umbra dUSDT" : "USDC"}</p><p className={account.ready ? "text-signal-ink" : "text-soft-ink"}>{account.ready ? "Ready" : "Needs setup"}</p></div><p className="mt-1 break-all text-xs text-muted-ink">Mint: {account.mint}</p><p className="mt-1 break-all text-xs text-muted-ink">ATA: {account.ata}</p></div>)}
      </div>
      {!ready && <Button type="button" onClick={prepare} disabled={busy} className="billing-primary-button">Simulate account setup</Button>}
      {preview && !ready && <div className="space-y-3 border-t border-stroke pt-4 text-sm text-soft-ink"><p className="font-semibold text-ink">Simulation succeeded</p><p>Estimated network fee: {sol(preview.feeLamports)} devnet SOL</p><p>Estimated token account rent: {sol(preview.rentLamports)} devnet SOL</p><p>Only the configured recipient wallet can approve this transaction. It creates missing token accounts and transfers no tokens.</p><a href={status.setupUrl} className="billing-primary-button">Open recipient wallet</a></div>}
      {ready && <p role="status" className="text-sm text-signal-ink">Both receiving accounts are ready. Checkout accepts only USDC and Umbra dUSDT.</p>}
    </>}
    <Button type="button" onClick={refresh} disabled={busy} className="rounded-lg border border-stroke px-4 py-2 text-sm font-medium text-ink disabled:opacity-50">Check accounts</Button>
    {error && <p role="alert" className="text-sm text-danger-ink">{error}</p>}
  </div>;
}
