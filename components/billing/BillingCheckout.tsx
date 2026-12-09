"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { createTransfer } from "@solana/pay";
import { PublicKey, type Transaction } from "@solana/web3.js";
import BigNumber from "bignumber.js";
import { isWalletRejection } from "@/lib/wallet-errors";
import PaymentResultDialog, { type PaymentResult } from "@/components/billing/PaymentResultDialog";

type Network = "devnet" | "mainnet";
type Intent = { id: string; token: "SOL"; network?: Network; payer?: string | null; recipient: string; reference: string; amount: string; amountLamports?: string; expiresAt: string };
type Prepared = { intentId: string; transaction: Transaction; expiresAt: number; feeLamports: number };

export default function BillingCheckout({ network = "devnet" }: { network?: Network }) {
  const storagePrefix = network === "mainnet" ? "billing-sol-mainnet:" : "billing-payment:";
  const { connection } = useConnection();
  const { publicKey, sendTransaction } = useWallet();
  const walletAddress = publicKey?.toBase58();
  const { setVisible } = useWalletModal();
  const [intent, setIntent] = useState<Intent | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<PaymentResult | null>(null);
  const inFlight = useRef(false);
  const started = useRef(false);
  const completed = useRef(false);

  const checkPayment = useCallback(async (current: Intent) => {
    if (completed.current) return;
    try {
      const response = await fetch(`/api/billing/intents/${current.id}/confirm`, { method: "POST" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not check payment");
      if (data.paid) {
        completed.current = true;
        try { window.localStorage.removeItem(`${storagePrefix}${current.id}`); } catch {}
        setResult({ kind: "success", detail: `Your $5 payment is finalized on Solana ${network}. Creator access is active.` });
      }
      else {
        try {
          const signature = window.localStorage.getItem(`${storagePrefix}${current.id}`);
          if (signature && signature !== "pending") {
            const status = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
            if (status.value[0]?.err) {
              window.localStorage.removeItem(`${storagePrefix}${current.id}`);
              setSubmitted(false);
              setPrepared(null);
              setResult({ kind: "failure", detail: `The transaction failed on Solana ${network}. You can try again.` });
              return;
            }
          }
        } catch {}
        setMessage(`Waiting for ${network} confirmation. You can check again.`);
      }
    } catch {
      setMessage("Payment confirmation is unavailable. Check again shortly.");
    }
  }, [connection, network, storagePrefix]);

  useEffect(() => {
    if (network === "mainnet") {
      setIntent(null);
      setPrepared(null);
      setSubmitted(false);
      started.current = false;
      if (!walletAddress) return;
    }
    let active = true;
    const url = network === "mainnet" ? `/api/billing/intents?network=mainnet&wallet=${encodeURIComponent(walletAddress!)}` : "/api/billing/intents";
    void fetch(url, { cache: "no-store" }).then(async (response) => {
      if (!response.ok) return;
      const data = await response.json();
      if (!active || started.current || !data.intent || data.intent.token !== "SOL" || (network === "mainnet" && (data.intent.network !== "mainnet" || data.intent.payer !== walletAddress || data.intent.sourceMint))) return;
      setIntent(data.intent);
      try {
        if (window.localStorage.getItem(`${storagePrefix}${data.intent.id}`)) {
          setSubmitted(true);
          void checkPayment(data.intent);
        }
      } catch {}
    }).catch(() => {});
    return () => { active = false; };
  }, [checkPayment, network, storagePrefix, walletAddress]);

  useEffect(() => {
    const ids: string[] = [];
    try {
      for (let i = 0; i < window.localStorage.length; i++) {
        const key = window.localStorage.key(i);
        if (key?.startsWith(storagePrefix) && window.localStorage.getItem(key)) ids.push(key.slice(storagePrefix.length));
      }
    } catch { return; }
    if (!ids.length) return;
    let active = true;
    const reconcile = async () => {
      if (completed.current) return;
      for (const id of ids) {
        try {
          const response = await fetch(`/api/billing/intents/${encodeURIComponent(id)}/confirm`, { method: "POST" });
          if (active && response.ok && (await response.json()).paid) {
            completed.current = true;
            try { window.localStorage.removeItem(`${storagePrefix}${id}`); } catch {}
            setResult({ kind: "success", detail: `Your $5 payment is finalized on Solana ${network}. Creator access is active.` });
            return;
          }
        } catch {}
      }
    };
    void reconcile();
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void reconcile(); }, 15_000);
    return () => { active = false; window.clearInterval(timer); };
  }, [network, storagePrefix]);

  useEffect(() => {
    if (!submitted || !intent) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") void checkPayment(intent);
    }, 6000);
    return () => window.clearInterval(timer);
  }, [submitted, intent, checkPayment]);

  async function pay() {
    if (inFlight.current) return;
    if (submitted && intent) { void checkPayment(intent); return; }
    if (!publicKey) { setVisible(true); return; }
    started.current = true;
    inFlight.current = true;
    setBusy(true);
    setMessage("");
    setResult(null);
    let paymentIntent: Intent | null = null;
    try {
      let current = intent;
      if (network === "mainnet" && current?.payer !== walletAddress) current = null;
      if (!current || Date.now() >= Date.parse(current.expiresAt)) {
        const response = await fetch("/api/billing/intents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(network === "mainnet" ? { token: "SOL", network, wallet: walletAddress } : { token: "SOL" }) });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Could not prepare SOL payment");
        current = data as Intent;
        setIntent(current);
      }
      if (current.token !== "SOL" || Date.now() >= Date.parse(current.expiresAt) || (network === "mainnet" && (current.network !== "mainnet" || current.payer !== walletAddress))) throw new Error("Quote expired or network changed. Try again.");
      paymentIntent = current;
      let transaction = prepared?.intentId === current.id && Date.now() < prepared.expiresAt ? prepared.transaction : null;
      if (!transaction) {
        transaction = await createTransfer(connection, publicKey, {
          recipient: new PublicKey(current.recipient), amount: new BigNumber(current.amount), reference: new PublicKey(current.reference),
        });
        if (network === "mainnet") {
          const simulation = await connection.simulateTransaction(transaction);
          if (simulation.value.err) throw new Error("Native SOL payment simulation failed. Check your balance and try again.");
          const fee = await connection.getFeeForMessage(transaction.compileMessage());
          if (fee.value === null || !current.amountLamports) throw new Error("Could not estimate the network fee.");
          const balance = await connection.getBalance(publicKey);
          if (BigInt(balance) < BigInt(current.amountLamports) + BigInt(fee.value)) throw new Error("Insufficient SOL for the payment and network fee.");
          setPrepared({ intentId: current.id, transaction, expiresAt: Date.now() + 45_000, feeLamports: fee.value });
          setMessage("Native SOL payment simulation succeeded. Review the amount and recipient before signing.");
          return;
        }
      }
      if (network === "mainnet") {
        try { window.localStorage.setItem(`${storagePrefix}${current.id}`, "pending"); } catch {}
      }
      const signature = await sendTransaction(transaction, connection);
      try { window.localStorage.setItem(`${storagePrefix}${current.id}`, signature); } catch {}
      setSubmitted(true);
      setMessage(`Payment sent. Waiting for ${network} confirmation.`);
      void checkPayment(current);
    } catch (error) {
      let mayHaveSubmitted = false;
      if (network === "mainnet" && paymentIntent) {
        try { mayHaveSubmitted = Boolean(window.localStorage.getItem(`${storagePrefix}${paymentIntent.id}`)); } catch {}
      }
      if (isWalletRejection(error)) {
        if (network === "mainnet" && paymentIntent) { try { window.localStorage.removeItem(`${storagePrefix}${paymentIntent.id}`); } catch {} }
        setResult({ kind: "failure", detail: "Payment cancelled in your wallet. You can try again." });
      } else if (mayHaveSubmitted) {
        setSubmitted(true);
        setResult({ kind: "uncertain", detail: "The wallet may have sent this payment. Check its status before starting another one." });
      } else setResult({ kind: "failure", detail: error instanceof Error ? error.message : "Payment unavailable. Try again." });
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  return (
    <section className="surface-card billing-checkout overflow-hidden" aria-labelledby="checkout-title">
      <div className="billing-checkout-header">
        <h2 id="checkout-title" className="font-display text-xl font-semibold tracking-tight text-ink">{network === "mainnet" ? "Pay with native SOL" : "One month of Creator access"}</h2>
        <p className="text-sm text-soft-ink">$5 equivalent in {network} SOL{intent && !submitted && Date.now() < Date.parse(intent.expiresAt) ? ` · ${intent.amount} SOL quoted` : ""}</p>
        {network === "mainnet" && prepared && intent && !submitted && <p className="text-xs text-soft-ink">Solana mainnet · {intent.amount} SOL to {intent.recipient} · Fee payer {walletAddress} · Estimated fee {prepared.feeLamports / 1e9} SOL · Simulation succeeded.</p>}
        <Button type="button" onClick={() => void pay()} disabled={busy} data-agent-confirm={intent && !submitted && (network === "devnet" || prepared) ? `Pay ${intent.amount} SOL on Solana ${network} to ${intent.recipient} for one month of Creator access` : undefined} className="billing-primary-button billing-pay-button">{busy ? "Opening wallet…" : submitted ? "Check payment" : network === "mainnet" ? prepared ? "Sign and pay $5 in SOL" : "Review native SOL payment" : "Pay $5 in SOL"}</Button>
        {message && <p role="status" className="text-sm text-soft-ink">{message}</p>}
      </div>
      <PaymentResultDialog result={result} onClose={() => { if (result?.kind === "success") window.location.reload(); else setResult(null); }} />
    </section>
  );
}
