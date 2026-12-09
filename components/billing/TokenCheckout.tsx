"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@ui-sdk/react/button";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { VersionedTransaction } from "@solana/web3.js";
import BigNumber from "bignumber.js";
import { isWalletRejection } from "@/lib/wallet-errors";
import PaymentResultDialog, { type PaymentResult } from "@/components/billing/PaymentResultDialog";

type Token = { mint: string; amount: string; decimals: number; name: string; symbol: string; image: string | null; usdValue: string | null; liquidityUsd: string | null; volume24hUsd: string | null; change24h: string | null; organicScore: number | null; verified: boolean; eligible: boolean; reasons: string[] };
type Intent = { id: string; recipient: string; amount: string; amountLamports: string; reference: string; expiresAt: string };
type Built = { transaction: string; expiresAt: string; feeLamports: string; sourceAmount: string; priceImpactPct: string; slippageBps: number; amountLamports: string; recipient: string; network: "mainnet" };

async function json(response: Response) {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Payment service is unavailable");
  return data;
}

function decodeBase64(value: string) { return Uint8Array.from(atob(value), (char) => char.charCodeAt(0)); }
function encodeBase64(value: Uint8Array) { return btoa(Array.from(value, (byte) => String.fromCharCode(byte)).join("")); }
function tokenBalance(token: Token) { return new BigNumber(token.amount).div(new BigNumber(10).pow(token.decimals)).toFormat(6).replace(/(\.\d*?[1-9])0+$|\.0+$/, "$1"); }

export default function TokenCheckout() {
  const { connection } = useConnection();
  const { publicKey, signTransaction } = useWallet();
  const { setVisible } = useWalletModal();
  const [tokens, setTokens] = useState<Token[]>([]);
  const [solLamports, setSolLamports] = useState<string | null>(null);
  const [paymentRecipient, setPaymentRecipient] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState<Token | null>(null);
  const [intent, setIntent] = useState<Intent | null>(null);
  const [built, setBuilt] = useState<Built | null>(null);
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<PaymentResult | null>(null);
  const discovery = useRef(0);
  const completed = useRef(false);
  const wallet = publicKey?.toBase58();

  const refresh = useCallback(async () => {
    const request = ++discovery.current;
    if (!wallet) { setTokens([]); setSolLamports(null); setPaymentRecipient(null); setMessage(""); return; }
    setLoading(true);
    setTokens([]);
    setSolLamports(null);
    setPaymentRecipient(null);
    setMessage("");
    try {
      const listing = await json(await fetch(`/api/billing/wallet-tokens?wallet=${encodeURIComponent(wallet)}`, { cache: "no-store" }));
      if (request !== discovery.current) return;
      setTokens(listing.tokens);
      setSolLamports(listing.solLamports);
      setPaymentRecipient(listing.paymentRecipient ?? null);
    } catch (error) {
      if (request !== discovery.current) return;
      setTokens([]);
      setSolLamports(null);
      setPaymentRecipient(null);
      setMessage(error instanceof Error ? error.message : "Token discovery is unavailable");
    }
    finally { if (request === discovery.current) setLoading(false); }
  }, [wallet]);

  useEffect(() => { setSelected(null); setIntent(null); setBuilt(null); setSubmitted(false); void refresh(); }, [refresh]);

  const confirm = useCallback(async (current: Pick<Intent, "id">) => {
    if (completed.current) return;
    try {
      const result = await json(await fetch(`/api/billing/intents/${current.id}/confirm`, { method: "POST" }));
      if (result.paid) {
        completed.current = true;
        if (wallet) window.localStorage.removeItem(`billing-mainnet:${wallet}`);
        window.localStorage.removeItem(`billing-mainnet-signature:${current.id}`);
        setResult({ kind: "success", detail: "Your $5 payment is finalized on Solana mainnet. Creator access is active." });
      }
      else {
        try {
          const signature = window.localStorage.getItem(`billing-mainnet-signature:${current.id}`);
          if (signature) {
            const status = await connection.getSignatureStatuses([signature], { searchTransactionHistory: true });
            if (status.value[0]?.err) {
              if (wallet) window.localStorage.removeItem(`billing-mainnet:${wallet}`);
              window.localStorage.removeItem(`billing-mainnet-signature:${current.id}`);
              setSubmitted(false);
              setBuilt(null);
              setResult({ kind: "failure", detail: "The transaction failed on Solana mainnet. Choose the token again for a fresh quote." });
              return;
            }
          }
        } catch {}
        setMessage("Waiting for finalized mainnet payment. You can check again.");
      }
    } catch { setMessage("Confirmation is unavailable. Check again shortly."); }
  }, [connection, wallet]);

  useEffect(() => {
    const key = wallet ? `billing-mainnet:${wallet}` : "";
    const id = key ? window.localStorage.getItem(key) : null;
    if (!id) return;
    void confirm({ id });
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void confirm({ id }); }, 15_000);
    return () => window.clearInterval(timer);
  }, [wallet, confirm]);

  useEffect(() => {
    if (!submitted || !intent) return;
    const timer = window.setInterval(() => { if (document.visibilityState === "visible") void confirm(intent); }, 6_000);
    return () => window.clearInterval(timer);
  }, [submitted, intent, confirm]);

  async function prepare(token: Token) {
    if (!wallet) { setVisible(true); return; }
    if (!token.eligible) return;
    setSelected(token); setIntent(null); setBuilt(null); setMessage(""); setBusy(true);
    try {
      const current = await json(await fetch("/api/billing/intents", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token: "SOL", network: "mainnet", sourceMint: token.mint, wallet }) })) as Intent;
      setIntent(current);
      const quote = await json(await fetch(`/api/billing/intents/${current.id}/build`, { method: "POST" })) as Built;
      setBuilt(quote);
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not prepare payment"); }
    finally { setBusy(false); }
  }

  async function pay() {
    if (!intent || !built || !selected || !wallet || busy) return;
    if (Date.now() >= Date.parse(built.expiresAt)) { setBuilt(null); setMessage("Swap quote expired. Choose the token again for a fresh quote."); return; }
    if (!signTransaction) { setResult({ kind: "failure", detail: "This wallet cannot sign the payment transaction." }); return; }
    setBusy(true); setMessage(""); setResult(null);
    try {
      const transaction = VersionedTransaction.deserialize(decodeBase64(built.transaction));
      const signed = await signTransaction(transaction);
      window.localStorage.setItem(`billing-mainnet:${wallet}`, intent.id);
      const response = await fetch(`/api/billing/intents/${intent.id}/submit`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ transaction: encodeBase64(signed.serialize()) }) });
      if (!response.ok && [400, 409].includes(response.status)) window.localStorage.removeItem(`billing-mainnet:${wallet}`);
      const submission = await json(response) as { signature: string };
      window.localStorage.setItem(`billing-mainnet-signature:${intent.id}`, submission.signature);
      setSubmitted(true);
      setMessage("Payment sent. Waiting for finalized mainnet confirmation.");
      void confirm(intent);
    } catch (error) {
      const mayHaveSubmitted = window.localStorage.getItem(`billing-mainnet:${wallet}`) === intent.id;
      if (mayHaveSubmitted && !isWalletRejection(error)) {
        setSubmitted(true);
        setResult({ kind: "uncertain", detail: "The signed payment may have been sent. Check its status before trying again." });
      } else setResult({ kind: "failure", detail: isWalletRejection(error) ? "Payment cancelled in your wallet. You can try again." : error instanceof Error ? error.message : "Payment failed. Try again." });
    } finally { setBusy(false); }
  }

  return <section className="surface-card billing-checkout overflow-hidden" aria-labelledby="token-checkout-title">
    <div className="billing-checkout-header">
      <h2 id="token-checkout-title" className="font-display text-xl font-semibold tracking-tight text-ink">Pay with a wallet token</h2>
      <p className="mt-1 text-sm text-soft-ink">Mainnet · Your token swaps to SOL in the same transaction as the $5 payment.</p>
      {!wallet ? <Button type="button" className="billing-primary-button mt-4" onClick={() => setVisible(true)}>Connect wallet to see tokens</Button> : <>
        {paymentRecipient === wallet && <p className="mt-4 text-sm text-soft-ink">This is the payment receiving wallet. Connect a different wallet to pay.</p>}
        {loading ? <p className="mt-4 text-sm text-soft-ink">Checking wallet tokens…</p> : message && solLamports === null ? null : tokens.length === 0 && paymentRecipient === wallet ? null : tokens.length === 0 ? <p className="mt-4 text-sm text-soft-ink">No SPL tokens with a balance in this Mainnet wallet. Pay with native SOL above, or connect a wallet holding tokens.</p> : <ul className="mt-4 space-y-2" aria-label="Wallet payment tokens">
          {tokens.map((token) => <li key={token.mint} className="rounded-xl border border-white/10 p-3">
            <div className="flex items-center gap-3">
              {token.image?.startsWith("https://") && <img src={token.image} alt="" width="32" height="32" className="h-8 w-8 rounded-full" loading="lazy" />}
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{token.name} <span className="font-normal text-soft-ink">{token.symbol}</span></p><p className="truncate text-xs text-muted-ink">{token.mint}</p></div>
              <div className="text-right"><p className="text-sm text-ink">{tokenBalance(token)} {token.symbol}</p><p className="text-xs text-muted-ink">{token.usdValue === null ? "Price unavailable" : `$${token.usdValue}`}</p></div>
            </div>
            <p className="mt-2 text-xs text-soft-ink">Liquidity {token.liquidityUsd ? `$${Number(token.liquidityUsd).toLocaleString()}` : "unknown"} · 24h volume {token.volume24hUsd ? `$${Number(token.volume24hUsd).toLocaleString()}` : "unknown"} · 24h change {token.change24h ?? "unknown"}% · organic score {token.organicScore ?? "unknown"}</p>
            {token.eligible ? <Button type="button" disabled={busy} onClick={() => void prepare(token)} className="mt-3 text-sm text-blue-300">{selected?.mint === token.mint && busy ? "Checking route…" : `Check ${token.symbol} route`}</Button> : <p className="mt-2 text-xs text-soft-ink">Unavailable: {token.reasons.join("; ")}</p>}
          </li>)}
        </ul>}
        <Button type="button" onClick={() => void refresh()} disabled={loading || busy} className="mt-3 text-xs text-soft-ink">Refresh balances</Button>
      </>}
      {selected && intent && built && !submitted && <div className="mt-5 rounded-xl border border-blue-400/30 p-4 text-sm text-ink">
        <p className="font-semibold">Review mainnet payment</p>
        <p className="mt-2">Spend up to {(Number(built.sourceAmount) / 10 ** selected.decimals).toLocaleString()} {selected.symbol} to pay {intent.amount} SOL ($5).</p>
        <p className="mt-1 break-all text-xs text-soft-ink">Recipient: {built.recipient}</p>
        <p className="mt-1 text-xs text-soft-ink">Fee payer: {wallet} · Estimated network fee: {Number(built.feeLamports) / 1e9} SOL · Max slippage: {built.slippageBps / 100}% · Price impact: {(Number(built.priceImpactPct) * 100).toFixed(2)}%</p>
        <p className="mt-1 text-xs text-soft-ink">Combined swap and payment simulation succeeded.</p>
        <p className="mt-1 text-xs text-soft-ink">Quote expires {new Date(built.expiresAt).toLocaleTimeString()}.</p>
        <Button type="button" onClick={() => void pay()} disabled={busy} data-agent-confirm={`Pay $5 in SOL on mainnet using ${selected.symbol} from ${selected.mint} to ${built.recipient}`} className="billing-primary-button mt-4">{busy ? "Opening wallet…" : "Sign and pay on mainnet"}</Button>
      </div>}
      {submitted && intent && <Button type="button" onClick={() => void confirm(intent)} className="billing-primary-button mt-4">Check payment</Button>}
      {message && <p role="status" className="mt-3 text-sm text-soft-ink">{message}</p>}
      <PaymentResultDialog result={result} onClose={() => { if (result?.kind === "success") window.location.reload(); else setResult(null); }} />
    </div>
  </section>;
}
