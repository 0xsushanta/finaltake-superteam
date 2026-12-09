import { createHash } from "node:crypto";
import BigNumber from "bignumber.js";
import {
  AddressLookupTableAccount, Connection, PublicKey, SystemProgram,
  TransactionMessage, VersionedTransaction,
} from "@solana/web3.js";
import { TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID } from "@solana/spl-token";
import { encode58, isSolanaAddress } from "@/lib/creator-billing";
import { redis } from "@/lib/redis";

export const WSOL_MINT = "So11111111111111111111111111111111111111112";
const CG = "https://api.coingecko.com/api/v3";
const JUP = "https://api.jup.ag";
const PUBLIC_MAINNET_RPC = "https://api.mainnet-beta.solana.com";
const MAINNET_GENESIS = "5eykt4UsFv8P8NJdTREpY1vzqKqZKvdpKuc147dw2N9d";
const checkedClusters = new Map<string, number>();

export async function verifyMainnet(connection: Connection, rpcUrl: string) {
  if ((checkedClusters.get(rpcUrl) ?? 0) > Date.now()) return;
  if (await connection.getGenesisHash() !== MAINNET_GENESIS) throw new Error("Configured RPC is not Solana mainnet");
  checkedClusters.set(rpcUrl, Date.now() + 5 * 60_000);
}

export function solanaPayTransfer(payer: string, recipient: string, reference: string, amountLamports: bigint) {
  const transfer = SystemProgram.transfer({ fromPubkey: new PublicKey(payer), toPubkey: new PublicKey(recipient), lamports: amountLamports });
  transfer.keys.push({ pubkey: new PublicKey(reference), isSigner: false, isWritable: false });
  return transfer;
}

export function mainnetConfig() {
  const rpcUrl = process.env.SOLANA_MAINNET_RPC_URL?.trim() || PUBLIC_MAINNET_RPC;
  const recipient = process.env.SOLANA_PAYMENT_RECIPIENT ?? "";
  if (!/^https:\/\//.test(rpcUrl) || !isSolanaAddress(recipient)) throw new Error("Mainnet payment recipient or RPC is not configured");
  return { rpcUrl, recipient, connection: new Connection(rpcUrl, { commitment: "confirmed", fetch: (url, options) => fetch(url, { ...options, signal: AbortSignal.timeout(10_000) }) }) };
}

async function apiJson(url: string, headers: Record<string, string>) {
  const response = await fetch(url, { headers, cache: "no-store", signal: AbortSignal.timeout(8_000) });
  if (!response.ok) {
    if (response.status === 429) throw new Error("Market services are busy. Try again shortly.");
    if (url.includes("/swap/v2/build") && [400, 404].includes(response.status)) throw new Error("No supported Jupiter swap route is available for this token");
    throw new Error(`Market service returned ${response.status}`);
  }
  return response.json();
}

async function cached<T>(key: string, ttl: number, get: () => Promise<T>): Promise<T> {
  try { const value = await redis.get<T>(key); if (value) return value; } catch {}
  const value = await get();
  try { await redis.set(key, value, { ex: ttl }); } catch {}
  return value;
}

type Market = { mint: string; name: string; symbol: string; image: string | null; price: string | null; reserve: string | null; volume24h: string | null; change24h: string | null; lastTrade: number | null; organicScore: number | null; verified: boolean; mintAuthority: string | null; freezeAuthority: string | null; topHoldersPercentage: number | null; decimals: number | null };

export function ineligibility(m: Market, balance: bigint, decimals: number, solLamports: bigint): string[] {
  const reasons: string[] = [];
  const number = (s: string | null) => s !== null && Number.isFinite(Number(s)) ? Number(s) : null;
  if (m.decimals !== null && m.decimals !== decimals) reasons.push("Token decimals do not match the mint");
  if (!m.price || number(m.price) === null || Number(m.price) <= 0) reasons.push("USD price is unavailable");
  if (number(m.reserve) === null || Number(m.reserve) < 25_000) reasons.push("Liquidity is below $25,000");
  if (number(m.volume24h) === null || Number(m.volume24h) < 5_000) reasons.push("24 hour trading volume is below $5,000");
  if (number(m.change24h) === null || Math.abs(Number(m.change24h)) > 40) reasons.push("24 hour price movement is too high or unavailable");
  if (!m.lastTrade || Date.now() - m.lastTrade * 1000 > 60 * 60_000) reasons.push("Recent trading data is unavailable");
  if (m.organicScore === null || m.organicScore < 40) reasons.push("Jupiter organic score is too low or unavailable");
  if (!m.verified && (m.mintAuthority || m.freezeAuthority || m.topHoldersPercentage === null || m.topHoldersPercentage > 50)) reasons.push("Unverified token has unsafe or unknown authority or holder concentration");
  if (m.price && new BigNumber(balance.toString()).div(new BigNumber(10).pow(decimals)).times(m.price).lt(5.15)) reasons.push("Balance does not cover $5 plus swap costs");
  if (solLamports < BigInt(3_000_000)) reasons.push("Keep at least 0.003 SOL for network fees and account rent");
  return reasons;
}

export async function walletTokens(wallet: string) {
  if (!isSolanaAddress(wallet)) throw new Error("Invalid wallet address");
  const { connection, rpcUrl, recipient } = mainnetConfig();
  await verifyMainnet(connection, rpcUrl);
  const owner = new PublicKey(wallet);
  const [sol, classic, token22] = await Promise.all([
    connection.getBalance(owner, "confirmed"),
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_PROGRAM_ID }, "confirmed"),
    connection.getParsedTokenAccountsByOwner(owner, { programId: TOKEN_2022_PROGRAM_ID }, "confirmed"),
  ]);
  if (classic.value.length + token22.value.length > 200) throw new Error("Wallet has too many token accounts to assess safely");
  const totals = new Map<string, { amount: bigint; decimals: number }>();
  for (const entry of [...classic.value, ...token22.value]) {
    const info = entry.account.data.parsed?.info;
    const mint = info?.mint;
    const tokenAmount = info?.tokenAmount;
    if (!isSolanaAddress(mint ?? "") || !/^\d+$/.test(tokenAmount?.amount ?? "") || !Number.isInteger(tokenAmount?.decimals) || tokenAmount.decimals < 0 || tokenAmount.decimals > 18) continue;
    const previous = totals.get(mint);
    if (previous && previous.decimals !== tokenAmount.decimals) continue;
    totals.set(mint, { amount: (previous?.amount ?? BigInt(0)) + BigInt(tokenAmount.amount), decimals: tokenAmount.decimals });
  }
  const mints = [...totals.keys()].filter((mint) => totals.get(mint)!.amount > BigInt(0));
  if (mints.length && (!process.env.COINGECKO_API_KEY || !process.env.JUPITER_API_KEY)) throw new Error("Token market data is not configured");
  const markets = await marketData(mints);
  const tokens = mints.map((mint) => {
    const balance = totals.get(mint)!;
    const market = markets.get(mint);
    const reasons = market ? ineligibility(market, balance.amount, balance.decimals, BigInt(sol)) : ["Market data or Jupiter token information is unavailable"];
    if (wallet === recipient) reasons.push("Connect a wallet different from the payment recipient");
    return { mint, amount: balance.amount.toString(), decimals: balance.decimals, name: market?.name ?? "Unknown token", symbol: market?.symbol ?? "?", image: market?.image ?? null, usdPrice: market?.price ?? null, usdValue: market?.price ? new BigNumber(balance.amount.toString()).div(new BigNumber(10).pow(balance.decimals)).times(market.price).toFixed(2) : null, liquidityUsd: market?.reserve ?? null, volume24hUsd: market?.volume24h ?? null, change24h: market?.change24h ?? null, organicScore: market?.organicScore ?? null, verified: market?.verified ?? false, eligible: reasons.length === 0, reasons };
  }).sort((a, b) => Number(b.usdValue ?? 0) - Number(a.usdValue ?? 0));
  return { solLamports: String(sol), paymentRecipient: recipient, tokens };
}

async function marketData(mints: string[]): Promise<Map<string, Market>> {
  const result = new Map<string, Market>();
  for (let i = 0; i < mints.length; i += 30) {
    const batch = mints.slice(i, i + 30);
    const key = `billing-market:${createHash("sha256").update(batch.join(",")).digest("hex")}`;
    const data = await cached(key, 45, async () => {
      const [cg, jup] = await Promise.all([
        apiJson(`${CG}/onchain/networks/solana/tokens/multi/${batch.join(",")}?include=top_pools`, { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY! }),
        apiJson(`${JUP}/tokens/v2/search?query=${batch.join(",")}`, { "x-api-key": process.env.JUPITER_API_KEY! }),
      ]);
      return { cg, jup };
    }) as { cg: { data?: Array<{ attributes?: Record<string, unknown> }>; included?: Array<{ id?: string; attributes?: Record<string, unknown> }> }; jup: Array<Record<string, unknown>> };
    const jup = new Map((Array.isArray(data.jup) ? data.jup : []).map((x) => [x.id, x]));
    const pools = new Map((data.cg.included ?? []).filter((x) => x.id?.startsWith("solana_")).map((x) => [x.id, x.attributes]));
    for (const token of data.cg.data ?? []) {
      const a = token.attributes ?? {};
      const mint = String(a.address ?? "");
      if (!batch.includes(mint)) continue;
      const j = jup.get(mint);
      if (!j) continue;
      const top = (token as { relationships?: { top_pools?: { data?: Array<{ id: string }> } } }).relationships?.top_pools?.data?.[0]?.id;
      const pool = top ? pools.get(top) : undefined;
      const audit = j.audit as Record<string, unknown> | undefined;
      result.set(mint, { mint, name: String(a.name ?? j.name ?? "Unknown token"), symbol: String(a.symbol ?? j.symbol ?? "?"), image: typeof a.image_url === "string" ? a.image_url : null, price: typeof a.price_usd === "string" ? a.price_usd : null, reserve: typeof a.total_reserve_in_usd === "string" ? a.total_reserve_in_usd : null, volume24h: typeof (a.volume_usd as Record<string, unknown> | undefined)?.h24 === "string" ? String((a.volume_usd as Record<string, unknown>).h24) : null, change24h: typeof (pool?.price_change_percentage as Record<string, unknown> | undefined)?.h24 === "string" ? String((pool?.price_change_percentage as Record<string, unknown>).h24) : null, lastTrade: Number(a.last_trade_timestamp) || null, organicScore: typeof j.organicScore === "number" ? j.organicScore : null, verified: j.isVerified === true, mintAuthority: typeof j.mintAuthority === "string" ? j.mintAuthority : null, freezeAuthority: typeof j.freezeAuthority === "string" ? j.freezeAuthority : null, topHoldersPercentage: typeof audit?.topHoldersPercentage === "number" ? audit.topHoldersPercentage : null, decimals: typeof j.decimals === "number" ? j.decimals : null });
    }
  }
  return result;
}

type ApiInstruction = { programId: string; accounts: Array<{ pubkey: string; isSigner: boolean; isWritable: boolean }>; data: string };
type Build = { inputMint: string; outputMint: string; inAmount: string; otherAmountThreshold: string; priceImpactPct: string; slippageBps: number; setupInstructions: ApiInstruction[]; swapInstruction: ApiInstruction; cleanupInstruction: ApiInstruction | null; otherInstructions: ApiInstruction[]; computeBudgetInstructions: ApiInstruction[]; addressesByLookupTableAddress: Record<string, string[]>; blockhashWithMetadata: { blockhash: number[]; lastValidBlockHeight: number } };

export async function buildTokenPayment(args: { wallet: string; mint: string; amountLamports: bigint; reference: string; recipient: string }) {
  if (!isSolanaAddress(args.wallet) || !isSolanaAddress(args.mint) || !isSolanaAddress(args.reference)) throw new Error("Invalid payment address");
  const { connection } = mainnetConfig();
  const listing = await walletTokens(args.wallet);
  const token = listing.tokens.find((t) => t.mint === args.mint);
  if (!token || !token.eligible || !token.usdPrice) throw new Error(token?.reasons.join("; ") || "Token is not eligible");
  const solPrice = await apiJson(`${CG}/simple/price?ids=solana&vs_currencies=usd`, { "x-cg-demo-api-key": process.env.COINGECKO_API_KEY! }) as { solana?: { usd?: number } };
  if (!solPrice.solana?.usd || solPrice.solana.usd <= 0) throw new Error("SOL price is unavailable");
  let input = new BigNumber(args.amountLamports.toString()).div(1e9).times(solPrice.solana.usd).div(token.usdPrice).times(new BigNumber(10).pow(token.decimals)).times(1.04).integerValue(BigNumber.ROUND_CEIL);
  const max = new BigNumber(token.amount);
  let build: Build | null = null;
  for (let attempt = 0; attempt < 3 && input.lte(max); attempt++) {
    const params = new URLSearchParams({ inputMint: args.mint, outputMint: WSOL_MINT, amount: input.toFixed(0), taker: args.wallet, nativeDestinationAccount: args.wallet, slippageBps: "100", transactionVersion: "0" });
    const candidate = await apiJson(`${JUP}/swap/v2/build?${params}`, { "x-api-key": process.env.JUPITER_API_KEY! }) as Build;
    if (candidate.inputMint !== args.mint || candidate.outputMint !== WSOL_MINT || candidate.inAmount !== input.toFixed(0)) throw new Error("Swap quote changed unexpectedly");
    if (Number(candidate.priceImpactPct) > 0.02 || !Number.isFinite(Number(candidate.priceImpactPct)) || candidate.slippageBps > 100) throw new Error("Price impact or slippage is too high");
    if (BigInt(candidate.otherAmountThreshold) >= args.amountLamports) { build = candidate; break; }
    input = input.times(new BigNumber(args.amountLamports.toString()).div(candidate.otherAmountThreshold).times(1.02)).integerValue(BigNumber.ROUND_CEIL);
  }
  if (!build) throw new Error("Balance or swap route cannot cover the subscription after slippage");
  const toIx = (ix: ApiInstruction) => {
    if (ix.accounts.some((account) => account.isSigner && account.pubkey !== args.wallet)) throw new Error("Swap requires an unexpected signer");
    return { programId: new PublicKey(ix.programId), keys: ix.accounts.map((a) => ({ pubkey: new PublicKey(a.pubkey), isSigner: a.isSigner, isWritable: a.isWritable })), data: Buffer.from(ix.data, "base64") };
  };
  const payer = new PublicKey(args.wallet);
  const transfer = solanaPayTransfer(args.wallet, args.recipient, args.reference, args.amountLamports);
  const instructions = [...build.computeBudgetInstructions.map(toIx), ...build.setupInstructions.map(toIx), toIx(build.swapInstruction), ...(build.cleanupInstruction ? [toIx(build.cleanupInstruction)] : []), ...build.otherInstructions.map(toIx), transfer];
  const alts = Object.entries(build.addressesByLookupTableAddress ?? {}).map(([key, addresses]) => new AddressLookupTableAccount({ key: new PublicKey(key), state: { deactivationSlot: BigInt("18446744073709551615"), lastExtendedSlot: 0, lastExtendedSlotStartIndex: 0, authority: undefined, addresses: addresses.map((a) => new PublicKey(a)) } }));
  const blockhash = encode58(Uint8Array.from(build.blockhashWithMetadata.blockhash));
  const compile = (ixs: typeof instructions) => new TransactionMessage({ payerKey: payer, recentBlockhash: blockhash, instructions: ixs }).compileToV0Message(alts);
  const message = compile(instructions);
  const tx = new VersionedTransaction(message);
  const simulation = await connection.simulateTransaction(tx, { sigVerify: false, commitment: "confirmed" });
  if (simulation.value.err) throw new Error("Combined swap and payment simulation failed");
  const fee = await connection.getFeeForMessage(message, "confirmed");
  if (!fee.value || BigInt(listing.solLamports) < BigInt(fee.value) + BigInt(2_000_000)) throw new Error("Insufficient SOL for fees and account rent");
  return { transaction: Buffer.from(tx.serialize()).toString("base64"), messageHash: createHash("sha256").update(message.serialize()).digest("hex"), sourceAmount: BigInt(build.inAmount), feeLamports: String(fee.value), priceImpactPct: build.priceImpactPct, slippageBps: build.slippageBps, expiresAt: new Date(Date.now() + 45_000) };
}

export function signedMessageHash(base64: string) {
  const tx = VersionedTransaction.deserialize(Buffer.from(base64, "base64"));
  if (!tx.signatures[0]?.some((byte) => byte !== 0)) throw new Error("Transaction is not signed");
  return { transaction: tx, hash: createHash("sha256").update(tx.message.serialize()).digest("hex") };
}
