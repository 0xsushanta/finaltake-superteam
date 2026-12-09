import BigNumber from "bignumber.js";

export async function quoteSol(): Promise<{ amountLamports: bigint; usdPerSol: string }> {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("CoinGecko key is missing");
  const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd&include_last_updated_at=true&precision=full", {
    headers: { "x-cg-demo-api-key": key }, cache: "no-store", signal: AbortSignal.timeout(8000),
  });
  if (!response.ok) throw new Error("SOL price unavailable");
  const data = await response.json() as { solana?: { usd?: number; last_updated_at?: number } };
  const price = data.solana?.usd;
  const updated = data.solana?.last_updated_at;
  if (typeof price !== "number" || !Number.isFinite(price) || price <= 0 || typeof updated !== "number" || !Number.isFinite(updated) || Math.abs(Date.now() - updated * 1000) > 5 * 60_000) throw new Error("SOL price is stale or invalid");
  const amount = new BigNumber(5).div(price).times("1000000000").integerValue(BigNumber.ROUND_CEIL);
  if (!amount.isFinite() || amount.lte(0) || amount.gt("9223372036854775807")) throw new Error("SOL quote is invalid");
  return { amountLamports: BigInt(amount.toFixed(0)), usdPerSol: String(price) };
}
