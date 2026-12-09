import { paymentConfig } from "@/lib/creator-billing";
import { recipientAccounts } from "@/lib/solana-payment";

export async function GET() {
  try {
    const config = paymentConfig();
    const accounts = await recipientAccounts(config.rpcUrl, config.recipient, { USDC: config.mints.USDC, USDT: config.mints.USDT });
    return Response.json({ network: "devnet", recipient: config.recipient, accounts, setupUrl: `solana:${new URL("/api/billing/recipient-setup", process.env.BETTER_AUTH_URL).toString()}` }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Could not check receiving accounts" }, { status: 503 });
  }
}
