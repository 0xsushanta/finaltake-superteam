import { afterEach, expect, test, vi } from "vitest";
import { encode58 } from "../lib/creator-billing";
import { solPaymentUrl, verifySolPayment } from "../lib/solana-payment";

const recipient = "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8";
const sender = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const reference = encode58(Uint8Array.from({ length: 32 }, (_, i) => i + 1));
const signature = encode58(Uint8Array.from({ length: 64 }, (_, i) => i + 1));
const createdAt = new Date("2026-11-29T12:00:00Z");
const expiresAt = new Date("2026-11-29T12:15:00Z");
const tx = { blockTime: Math.floor(createdAt.getTime() / 1000) + 30, meta: { err: null, preBalances: [1000000, 1000000], postBalances: [1000000, 26000000] }, transaction: { message: { accountKeys: [{ pubkey: reference }, { pubkey: recipient }], instructions: [{ program: "system", parsed: { type: "transfer", info: { source: sender, destination: recipient, lamports: 25_000_000 } } }] } } };
const args = { rpcUrl: "https://example.test/rpc", signature, recipient, reference, amountLamports: BigInt(25_000_000), createdAt, expiresAt };

afterEach(() => vi.unstubAllGlobals());

async function verify(result: unknown) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result }) }));
  return verifySolPayment(args);
}

test("native SOL request omits SPL token", () => {
  const url = solPaymentUrl({ recipient, reference, amountLamports: args.amountLamports });
  const params = new URLSearchParams(url.split("?")[1]);
  expect(params.get("amount")).toBe("0.025");
  expect(params.has("spl-token")).toBe(false);
});

test("verifies a finalized exact native transfer and rejects mismatches", async () => {
  expect(await verify(tx)).toBe(true);
  expect(await verify({ ...tx, transaction: { message: { ...tx.transaction.message, accountKeys: [] } } })).toBe(false);
  expect(await verify({ ...tx, transaction: { message: { ...tx.transaction.message, instructions: [{ program: "system", parsed: { type: "transfer", info: { source: sender, destination: recipient, lamports: 24_999_999 } } }] } } })).toBe(false);
  expect(await verify({ ...tx, blockTime: Math.floor(expiresAt.getTime() / 1000) + 1 })).toBe(false);
  expect(await verify({ ...tx, meta: { ...tx.meta, err: "failed" } })).toBe(false);
  expect(await verify({ ...tx, meta: { ...tx.meta, postBalances: [1000000, 1000000] } })).toBe(false);
  expect(await verify({ ...tx, transaction: { message: { ...tx.transaction.message, instructions: [{ program: "system", parsed: { type: "transfer", info: { source: recipient, destination: recipient, lamports: 25_000_000 } } }] } } })).toBe(false);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: tx }) }));
  expect(await verifySolPayment({ ...args, payer: sender })).toBe(true);
  expect(await verifySolPayment({ ...args, payer: "11111111111111111111111111111111" })).toBe(false);
});
