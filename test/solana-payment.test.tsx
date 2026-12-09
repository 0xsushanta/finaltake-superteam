import { afterEach, expect, test, vi } from "vitest";
import { encode58 } from "../lib/creator-billing";
import { findFinalizedPayment, paymentUrl, verifyPayment } from "../lib/solana-payment";

const signature = encode58(Uint8Array.from({ length: 64 }, (_, i) => i + 1));
const recipient = "2bfNhoB5c8fspFi3BaCvudNRH79Fvfs2WkjfsG1KH4j8";
const mint = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const reference = encode58(Uint8Array.from({ length: 32 }, (_, i) => i + 1));
const createdAt = new Date("2026-11-29T12:00:00Z");
const expiresAt = new Date("2026-11-30T12:00:00Z");

const transaction = {
  blockTime: Math.floor(createdAt.getTime() / 1000) + 5,
  transaction: { message: { accountKeys: [{ pubkey: reference }] } },
  meta: {
    err: null,
    preTokenBalances: [{ owner: recipient, mint, uiTokenAmount: { amount: "1000000", decimals: 6 } }],
    postTokenBalances: [{ owner: recipient, mint, uiTokenAmount: { amount: "6000000", decimals: 6 } }],
  },
};

afterEach(() => vi.unstubAllGlobals());

async function check(tx: typeof transaction) {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ result: tx }) }));
  return verifyPayment({ rpcUrl: "https://solana-devnet.g.alchemy.com/v2/test", signature, recipient, mint, reference, createdAt, expiresAt });
}

test("accepts a finalized exact-amount payment for this reference", async () => {
  expect(await check(transaction)).toBe(true);
  expect(fetch).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ method: "POST" }));
  const request = (fetch as ReturnType<typeof vi.fn>).mock.calls[0][1];
  expect(JSON.parse(request.body).params[1].commitment).toBe("finalized");
});

test("rejects wrong reference, token, amount, decimals, and payment time", async () => {
  expect(await check({ ...transaction, transaction: { message: { accountKeys: [] } } })).toBe(false);
  expect(await check({ ...transaction, meta: { ...transaction.meta, postTokenBalances: [{ owner: recipient, mint: reference, uiTokenAmount: { amount: "6000000", decimals: 6 } }] } })).toBe(false);
  expect(await check({ ...transaction, meta: { ...transaction.meta, postTokenBalances: [{ owner: recipient, mint, uiTokenAmount: { amount: "5999999", decimals: 6 } }] } })).toBe(false);
  expect(await check({ ...transaction, meta: { ...transaction.meta, postTokenBalances: [{ owner: recipient, mint, uiTokenAmount: { amount: "6000000", decimals: 9 } }] } })).toBe(false);
  expect(await check({ ...transaction, blockTime: Math.floor(expiresAt.getTime() / 1000) + 120 })).toBe(false);
});

test("checkout uses a Solana Pay token transfer request with a unique reference", () => {
  const url = paymentUrl({ recipient, mint, reference, token: "USDC" });
  expect(url.startsWith(`solana:${recipient}?`)).toBe(true);
  const params = new URLSearchParams(url.split("?")[1]);
  expect(Object.fromEntries(params)).toMatchObject({ amount: "5", "spl-token": mint, reference, label: "Finaltake" });
});

test("finds a finalized payment by reference and validates its transfer", async () => {
  const fetchMock = vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ result: [{ signature, err: null, blockTime: Math.floor(createdAt.getTime() / 1000) + 5 }] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ result: transaction }) });
  vi.stubGlobal("fetch", fetchMock);
  expect(await findFinalizedPayment({ rpcUrl: "https://solana-devnet.g.alchemy.com/v2/test", recipient, mint, reference, createdAt, expiresAt })).toBe(signature);
  expect(JSON.parse(fetchMock.mock.calls[0][1].body).method).toBe("getSignaturesForAddress");
});

test("does not accept a matching reference with the wrong transfer", async () => {
  vi.stubGlobal("fetch", vi.fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ result: [{ signature, err: null }] }) })
    .mockResolvedValueOnce({ ok: true, json: async () => ({ result: { ...transaction, meta: { ...transaction.meta, postTokenBalances: [] } } }) }));
  expect(await findFinalizedPayment({ rpcUrl: "https://solana-devnet.g.alchemy.com/v2/test", recipient, mint, reference, createdAt, expiresAt })).toBeNull();
});
