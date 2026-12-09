import { randomBytes } from "node:crypto";
import { prisma } from "@/lib/database";

export const TRIAL_MS = 5 * 24 * 60 * 60 * 1000;
export const PAYMENT_AMOUNT = BigInt(5_000_000);
export const USDC_DEVNET_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export const DUSDT_DEVNET_MINT = "DXQwBNGgyQ2BzGWxEriJPVmXYFQBsQbXvfvfSNTaJkL6";
const BASE58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

export function decode58(value: string): Uint8Array {
  let number = BigInt(0);
  for (const char of value) {
    const digit = BASE58.indexOf(char);
    if (digit < 0) throw new Error("Invalid base58");
    number = number * BigInt(58) + BigInt(digit);
  }
  const bytes: number[] = [];
  while (number > BigInt(0)) { bytes.unshift(Number(number % BigInt(256))); number /= BigInt(256); }
  for (const char of value) { if (char !== "1") break; bytes.unshift(0); }
  return Uint8Array.from(bytes);
}

export function encode58(bytes: Uint8Array): string {
  let number = BigInt(0);
  for (const byte of bytes) number = number * BigInt(256) + BigInt(byte);
  let result = "";
  while (number > BigInt(0)) { result = BASE58[Number(number % BigInt(58))] + result; number /= BigInt(58); }
  for (const byte of bytes) { if (byte !== 0) break; result = "1" + result; }
  return result || "1";
}

export function isSolanaAddress(value: string): boolean {
  if (value.length < 32 || value.length > 44) return false;
  try { return decode58(value).length === 32; } catch { return false; }
}

export function newReference() { return encode58(randomBytes(32)); }

export function paymentConfig() {
  const recipient = process.env.SOLANA_PAYMENT_RECIPIENT ?? "";
  if (!isSolanaAddress(recipient)) throw new Error("SOLANA_PAYMENT_RECIPIENT must be a Solana address");
  const rpcUrl = process.env.SOLANA_DEVNET_RPC_URL ?? "";
  if (!/^https:\/\/solana-devnet\.g\.alchemy\.com\/v2\/[A-Za-z0-9_-]+$/.test(rpcUrl)) throw new Error("SOLANA_DEVNET_RPC_URL must be an Alchemy devnet endpoint");
  const usdtMint = process.env.SOLANA_DEVNET_USDT_MINT;
  if (usdtMint && usdtMint !== DUSDT_DEVNET_MINT) throw new Error("SOLANA_DEVNET_USDT_MINT must be Umbra dUSDT");
  return { recipient, rpcUrl, mints: { USDC: USDC_DEVNET_MINT, USDT: DUSDT_DEVNET_MINT } };
}

export async function creatorBilling(userId: string) {
  const [user, latest] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { createdAt: true } }),
    prisma.paymentIntent.findFirst({ where: { userId, paidAt: { not: null } }, orderBy: { coverageEndsAt: "desc" }, select: { coverageEndsAt: true, paidAt: true } }),
  ]);
  const trialEnd = new Date(user.createdAt.getTime() + TRIAL_MS);
  const accessUntil = latest?.coverageEndsAt && latest.coverageEndsAt > trialEnd ? latest.coverageEndsAt : trialEnd;
  return { trialEnd, accessUntil, paidAt: latest?.paidAt ?? null, active: accessUntil.getTime() > Date.now() };
}

export async function creatorPaymentRequired(userId: string) {
  if ((await creatorBilling(userId)).active) return null;
  return Response.json({ error: "Your 5-day trial has ended. Pay $5 for a month of Creator access.", billingUrl: "/billing" }, { status: 402 });
}

export function addBillingMonth(date: Date) {
  const next = new Date(date);
  const day = next.getUTCDate();
  next.setUTCDate(1);
  next.setUTCMonth(next.getUTCMonth() + 1);
  const last = new Date(Date.UTC(next.getUTCFullYear(), next.getUTCMonth() + 1, 0)).getUTCDate();
  next.setUTCDate(Math.min(day, last));
  return next;
}
