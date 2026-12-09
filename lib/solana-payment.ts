import { decode58, isSolanaAddress, PAYMENT_AMOUNT } from "@/lib/creator-billing";
import { encodeURL } from "@solana/pay";
import { PublicKey } from "@solana/web3.js";
import BigNumber from "bignumber.js";
import {
  address,
  appendTransactionMessageInstructions,
  compileTransaction,
  createNoopSigner,
  createSolanaRpc,
  createTransactionMessage,
  getBase64EncodedWireTransaction,
  pipe,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
} from "@solana/kit";
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from "@solana-program/token";

type TokenBalance = { owner?: string; mint?: string; uiTokenAmount?: { amount?: string; decimals?: number } };
type ParsedTx = {
  blockTime?: number | null;
  meta?: { err: unknown; preTokenBalances?: TokenBalance[]; postTokenBalances?: TokenBalance[] } | null;
  transaction?: { message?: { accountKeys?: Array<string | { pubkey: string }> } };
};

type RecipientTokenAccount = { token: "USDC" | "USDT"; mint: string; ata: string; ready: boolean };

export async function recipientAccounts(rpcUrl: string, recipient: string, mints: Partial<Record<"USDC" | "USDT", string>>): Promise<RecipientTokenAccount[]> {
  const rpc = createSolanaRpc(rpcUrl);
  return Promise.all((Object.entries(mints) as Array<["USDC" | "USDT", string]>).map(async ([token, mint]) => {
    const [ata] = await findAssociatedTokenPda({ owner: address(recipient), mint: address(mint), tokenProgram: TOKEN_PROGRAM_ADDRESS });
    const result = await rpc.getAccountInfo(ata, { encoding: "jsonParsed", commitment: "finalized" }).send();
    const data = result.value?.data;
    const info = (data && typeof data === "object" && "parsed" in data ? data.parsed?.info : null) as { owner?: string; mint?: string; tokenAmount?: { decimals?: number } } | null;
    return { token, mint, ata, ready: result.value?.owner === TOKEN_PROGRAM_ADDRESS && info?.owner === recipient && info?.mint === mint && info?.tokenAmount?.decimals === 6 };
  }));
}

export async function buildRecipientSetupTransaction(args: { rpcUrl: string; recipient: string; mints: { USDC: string; USDT: string } }) {
  const accounts = await recipientAccounts(args.rpcUrl, args.recipient, args.mints);
  const rpc = createSolanaRpc(args.rpcUrl);
  const payer = createNoopSigner(address(args.recipient));
  const instructions = accounts.map(({ ata, mint }) => getCreateAssociatedTokenIdempotentInstruction({
    payer,
    ata: address(ata),
    owner: payer.address,
    mint: address(mint),
    tokenProgram: TOKEN_PROGRAM_ADDRESS,
  }));
  const { value: blockhash } = await rpc.getLatestBlockhash({ commitment: "confirmed" }).send();
  const message = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  const compiled = compileTransaction(message);
  const transaction = getBase64EncodedWireTransaction(compiled);
  const simulation = await rpc.simulateTransaction(transaction, { encoding: "base64", sigVerify: false, commitment: "confirmed" }).send();
  if (simulation.value.err) throw new Error(`ATA setup simulation failed: ${JSON.stringify(simulation.value.err)}`);
  const fee = await rpc.getFeeForMessage(Buffer.from(compiled.messageBytes).toString("base64") as Parameters<typeof rpc.getFeeForMessage>[0]).send();
  const rentPerAccount = await rpc.getMinimumBalanceForRentExemption(BigInt(165)).send();
  return { transaction, accounts, feeLamports: String(fee.value ?? 0), rentLamports: String(BigInt(rentPerAccount) * BigInt(accounts.filter((item) => !item.ready).length)), simulation: "succeeded" as const };
}

export function paymentUrl(args: { recipient: string; mint: string; reference: string; token: "USDC" | "USDT" }) {
  if (![args.recipient, args.mint, args.reference].every(isSolanaAddress)) throw new Error("Invalid payment address");
  return encodeURL({
    recipient: new PublicKey(args.recipient),
    amount: new BigNumber(5),
    splToken: new PublicKey(args.mint),
    reference: new PublicKey(args.reference),
    label: "Finaltake",
    message: `One month of Creator access (${args.token === "USDT" ? "dUSDT" : "USDC"})`,
  }).toString();
}

export async function findFinalizedPayment(args: {
  rpcUrl: string; recipient: string; mint: string; reference: string; createdAt: Date; expiresAt: Date;
}): Promise<string | null> {
  if (!isSolanaAddress(args.reference)) return null;
  const response = await fetch(args.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [args.reference, { commitment: "finalized", limit: 100 }] }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Solana RPC unavailable");
  const payload = await response.json() as { error?: unknown; result?: Array<{ signature?: string; err?: unknown; blockTime?: number | null }> };
  if (payload.error || !Array.isArray(payload.result)) throw new Error("Solana RPC error");
  for (const candidate of payload.result) {
    if (candidate.err !== null || typeof candidate.signature !== "string") continue;
    if (candidate.blockTime && candidate.blockTime * 1000 < args.createdAt.getTime() - 60_000) break;
    if (await verifyPayment({ ...args, signature: candidate.signature })) return candidate.signature;
  }
  return null;
}

export async function verifyPayment(args: {
  rpcUrl: string; signature: string; recipient: string; mint: string; reference: string; createdAt: Date; expiresAt: Date;
}): Promise<boolean> {
  if (!isSolanaAddress(args.recipient) || !isSolanaAddress(args.mint) || !isSolanaAddress(args.reference)) return false;
  try { if (decode58(args.signature).length !== 64) return false; } catch { return false; }
  const response = await fetch(args.rpcUrl, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [args.signature, { commitment: "finalized", encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }] }),
    cache: "no-store",
  });
  if (!response.ok) throw new Error("Solana RPC unavailable");
  const payload = await response.json() as { error?: unknown; result?: ParsedTx | null };
  if (payload.error) throw new Error("Solana RPC error");
  const tx = payload.result;
  if (!tx?.meta || tx.meta.err !== null || !tx.transaction?.message?.accountKeys) return false;
  if (!tx.blockTime || tx.blockTime * 1000 < args.createdAt.getTime() - 60_000 || tx.blockTime * 1000 > args.expiresAt.getTime()) return false;
  const keys = tx.transaction.message.accountKeys.map((key) => typeof key === "string" ? key : key.pubkey);
  if (!keys.includes(args.reference)) return false;
  const balance = (list: TokenBalance[] | undefined) => list?.filter((entry) => entry.owner === args.recipient && entry.mint === args.mint && entry.uiTokenAmount?.decimals === 6)
    .reduce((sum, entry) => sum + BigInt(entry.uiTokenAmount?.amount ?? "0"), BigInt(0)) ?? BigInt(0);
  return balance(tx.meta.postTokenBalances) - balance(tx.meta.preTokenBalances) === PAYMENT_AMOUNT;
}


export function solPaymentUrl(args: { recipient: string; reference: string; amountLamports: bigint }) {
  if (!isSolanaAddress(args.recipient) || !isSolanaAddress(args.reference) || args.amountLamports <= BigInt(0)) throw new Error("Invalid SOL payment");
  return encodeURL({ recipient: new PublicKey(args.recipient), amount: new BigNumber(args.amountLamports.toString()).div("1000000000"), reference: new PublicKey(args.reference), label: "Finaltake", message: "One month of Creator access (SOL)" }).toString();
}

export async function verifySolPayment(args: { rpcUrl: string; signature: string; recipient: string; reference: string; amountLamports: bigint; createdAt: Date; expiresAt: Date; payer?: string }) {
  if (!isSolanaAddress(args.recipient) || !isSolanaAddress(args.reference) || args.amountLamports <= BigInt(0)) return false;
  try { if (decode58(args.signature).length !== 64) return false; } catch { return false; }
  const response = await fetch(args.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getTransaction", params: [args.signature, { commitment: "finalized", encoding: "jsonParsed", maxSupportedTransactionVersion: 1 }] }), cache: "no-store" });
  if (!response.ok) throw new Error("Solana RPC unavailable");
  const payload = await response.json() as { error?: unknown; result?: { blockTime?: number | null; meta?: { err: unknown; preBalances?: number[]; postBalances?: number[] } | null; transaction?: { message?: { accountKeys?: Array<string | { pubkey: string }>; instructions?: Array<{ program?: string; programId?: string; parsed?: { type?: string; info?: { source?: string; destination?: string; lamports?: number | string } } }> } } } | null };
  if (payload.error) throw new Error("Solana RPC error");
  const tx = payload.result;
  if (!tx?.meta || tx.meta.err !== null || !tx.blockTime || !tx.transaction?.message?.accountKeys) return false;
  if (tx.blockTime * 1000 < args.createdAt.getTime() - 60_000 || tx.blockTime * 1000 > args.expiresAt.getTime()) return false;
  const keys = tx.transaction.message.accountKeys.map((key) => typeof key === "string" ? key : key.pubkey);
  if (!keys.includes(args.reference)) return false;
  const recipientIndex = keys.indexOf(args.recipient);
  const before = tx.meta.preBalances?.[recipientIndex];
  const after = tx.meta.postBalances?.[recipientIndex];
  if (recipientIndex < 0 || !Number.isSafeInteger(before) || !Number.isSafeInteger(after)) return false;
  const transfers = tx.transaction.message.instructions?.filter((item) => (item.program === "system" || item.programId === "11111111111111111111111111111111") && item.parsed?.type === "transfer" && item.parsed.info?.destination === args.recipient) ?? [];
  return transfers.length === 1 && transfers[0].parsed?.info?.source !== args.recipient && isSolanaAddress(transfers[0].parsed?.info?.source ?? "") && (!args.payer || transfers[0].parsed?.info?.source === args.payer) && String(transfers[0].parsed?.info?.lamports) === args.amountLamports.toString() && BigInt(after!) - BigInt(before!) === args.amountLamports;
}

export async function findFinalizedSolPayment(args: { rpcUrl: string; recipient: string; reference: string; amountLamports: bigint; createdAt: Date; expiresAt: Date; payer?: string }): Promise<string | null> {
  const response = await fetch(args.rpcUrl, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getSignaturesForAddress", params: [args.reference, { commitment: "finalized", limit: 100 }] }), cache: "no-store" });
  if (!response.ok) throw new Error("Solana RPC unavailable");
  const payload = await response.json() as { error?: unknown; result?: Array<{ signature?: string; err?: unknown; blockTime?: number | null }> };
  if (payload.error || !Array.isArray(payload.result)) throw new Error("Solana RPC error");
  for (const candidate of payload.result) {
    if (candidate.err !== null || typeof candidate.signature !== "string") continue;
    if (candidate.blockTime && candidate.blockTime * 1000 < args.createdAt.getTime() - 60_000) break;
    if (await verifySolPayment({ ...args, signature: candidate.signature })) return candidate.signature;
  }
  return null;
}
