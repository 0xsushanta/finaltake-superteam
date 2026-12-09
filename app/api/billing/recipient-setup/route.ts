import { paymentConfig } from "@/lib/creator-billing";
import { buildRecipientSetupTransaction } from "@/lib/solana-payment";
import { getClientIp, rateLimit } from "@/lib/rate-limit";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Cache-Control": "no-store" };

export function OPTIONS() { return new Response(null, { status: 204, headers: cors }); }

export function GET() {
  return Response.json({ label: "Finaltake receiving accounts", icon: new URL("/finaltake-glyph.svg", process.env.BETTER_AUTH_URL).toString() }, { headers: cors });
}

export async function POST(request: Request) {
  const limit = await rateLimit(`recipient-setup:${getClientIp(request)}`, "strict");
  if (!limit.success) return Response.json({ error: "Too many setup requests" }, { status: 429, headers: cors });
  const body = await request.json().catch(() => null) as { account?: string } | null;
  try {
    const config = paymentConfig();
    if (body?.account !== config.recipient) return Response.json({ error: "Connect the configured recipient wallet" }, { status: 403, headers: cors });
    const result = await buildRecipientSetupTransaction({ rpcUrl: config.rpcUrl, recipient: config.recipient, mints: { USDC: config.mints.USDC, USDT: config.mints.USDT } });
    if (result.accounts.every((item) => item.ready)) return Response.json({ error: "Both receiving accounts already exist" }, { status: 409, headers: cors });
    return Response.json({ transaction: result.transaction, message: "Create Finaltake's USDC and dUSDT receiving accounts on Solana devnet. No tokens are transferred.", simulation: result.simulation, feeLamports: result.feeLamports, rentLamports: result.rentLamports, accounts: result.accounts }, { headers: cors });
  } catch {
    return Response.json({ error: "Could not simulate receiving account setup" }, { status: 422, headers: cors });
  }
}
