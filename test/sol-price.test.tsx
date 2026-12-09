import { afterEach, expect, test, vi } from "vitest";
import { quoteSol } from "../lib/sol-price";

afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

test("quotes five USD in whole lamports, rounding up", async () => {
  vi.stubEnv("COINGECKO_API_KEY", "test-key");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ solana: { usd: 200, last_updated_at: Math.floor(Date.now() / 1000) } }) }));
  expect(await quoteSol()).toEqual({ amountLamports: BigInt(25_000_000), usdPerSol: "200" });
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("ids=solana"), expect.objectContaining({ headers: { "x-cg-demo-api-key": "test-key" } }));
});

test("rejects stale and invalid prices", async () => {
  vi.stubEnv("COINGECKO_API_KEY", "test-key");
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ({ solana: { usd: 0, last_updated_at: 1 } }) }));
  await expect(quoteSol()).rejects.toThrow();
});
