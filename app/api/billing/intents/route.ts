import BigNumber from "bignumber.js";
import { quoteSol } from "@/lib/sol-price";
import { getSessionOrError } from "@/lib/api-auth";
import { newReference, paymentConfig } from "@/lib/creator-billing";
import { prisma, type PaymentIntent } from "@/lib/database";
import { paymentUrl, solPaymentUrl } from "@/lib/solana-payment";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { isSolanaAddress } from "@/lib/creator-billing";
import { mainnetConfig, verifyMainnet, walletTokens } from "@/lib/token-payments";

function paymentResponse(intent: PaymentIntent, config: ReturnType<typeof paymentConfig>) {
  const token = intent.token as "SOL" | "USDC" | "USDT";
  const amount = token === "SOL" && intent.amountLamports ? new BigNumber(intent.amountLamports.toString()).div("1000000000").toFixed(9).replace(/0+$/, "").replace(/\.$/, "") : "5";
  const url = token === "SOL" && intent.amountLamports ? solPaymentUrl({ recipient: config.recipient, reference: intent.reference, amountLamports: intent.amountLamports }) : paymentUrl({ recipient: config.recipient, mint: intent.mint!, reference: intent.reference, token: token as "USDC" | "USDT" });
  return { id: intent.id, token, reference: intent.reference, recipient: config.recipient, mint: intent.mint, amount, amountLamports: intent.amountLamports?.toString() ?? null, network: intent.network, payer: intent.payer, sourceMint: intent.sourceMint, expiresAt: intent.expiresAt, url };
}

export async function GET(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can view payment requests" }, { status: 403 });
  try {
    const params = new URL(request.url).searchParams;
    const network = params.get("network") ?? "devnet";
    if (network !== "devnet" && network !== "mainnet") return Response.json({ error: "Invalid network" }, { status: 400 });
    const wallet = params.get("wallet");
    if (network === "mainnet" && !isSolanaAddress(wallet ?? "")) return Response.json({ error: "Connect a mainnet wallet" }, { status: 400 });
    const mainnet = network === "mainnet" ? mainnetConfig() : null;
    if (mainnet) await verifyMainnet(mainnet.connection, mainnet.rpcUrl);
    const config = mainnet ? { ...mainnet, mints: { USDC: "", USDT: "" } } : paymentConfig();
    const intent = await prisma.paymentIntent.findFirst({
      where: { userId: session.user.id, token: "SOL", network, payer: mainnet ? wallet : undefined, sourceMint: null, paidAt: null, expiresAt: { gt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } },
      orderBy: { createdAt: "desc" },
    });
    if (!intent) return Response.json({ intent: null });
    if (intent.token === "SOL" ? !intent.amountLamports : config.mints[intent.token as keyof typeof config.mints] !== intent.mint) return Response.json({ intent: null });
    return Response.json({ intent: paymentResponse(intent, config) }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not load SOL payment intent", error);
    return Response.json({ error: "Payment checkout is unavailable" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can pay for Creator access" }, { status: 403 });
  const limit = await rateLimit(`billing:${session.user.id}`, "strict");
  if (!limit.success) return rateLimitResponse(limit);
  const body = await request.json().catch(() => null) as { token?: string; network?: string; sourceMint?: string; wallet?: string } | null;
  if (body?.token !== "SOL") return Response.json({ error: "Only SOL settlement is available" }, { status: 400 });
  const mainnet = body.network === "mainnet";
  if (mainnet) {
    const paymentLimit = await rateLimit(`billing-mainnet-intent:${session.user.id}`, "billing");
    if (!paymentLimit.success) return rateLimitResponse(paymentLimit);
  }
  if (body.network && !["devnet", "mainnet"].includes(body.network)) return Response.json({ error: "Invalid network" }, { status: 400 });
  if (mainnet && (!isSolanaAddress(body.wallet ?? "") || (body.sourceMint != null && !isSolanaAddress(body.sourceMint)))) return Response.json({ error: "Connect a wallet and choose a valid payment asset" }, { status: 400 });
  if (!mainnet && body.sourceMint != null) return Response.json({ error: "Devnet accepts native SOL only" }, { status: 400 });
  let config: ReturnType<typeof paymentConfig>;
  try {
    if (mainnet) {
      const settings = mainnetConfig();
      await verifyMainnet(settings.connection, settings.rpcUrl);
      config = { ...settings, mints: { USDC: "", USDT: "" } };
    } else config = paymentConfig();
    if (mainnet && body.wallet === config.recipient) return Response.json({ error: "Connect a wallet different from the payment recipient" }, { status: 400 });
    if (mainnet && body.sourceMint) {
      const listing = await walletTokens(body.wallet!);
      const selected = listing.tokens.find((token) => token.mint === body.sourceMint);
      if (!selected?.eligible) return Response.json({ error: selected?.reasons.join("; ") || "Token is not eligible" }, { status: 400 });
    }
  } catch (error) {
    console.error("Payment configuration is unavailable", error);
    return Response.json({ error: "Payment configuration is unavailable. Please try again later." }, { status: 503 });
  }
  let quote: Awaited<ReturnType<typeof quoteSol>>;
  try {
    quote = await quoteSol();
  } catch (error) {
    console.error("SOL price quote is unavailable", error);
    return Response.json({ error: "SOL price is unavailable. Please try again shortly." }, { status: 503 });
  }
  try {
    const intent = await prisma.paymentIntent.create({ data: { userId: session.user.id, token: "SOL", mint: null, amountLamports: quote.amountLamports, usdPerSol: quote.usdPerSol, reference: newReference(), expiresAt: new Date(Date.now() + 15 * 60_000), network: mainnet ? "mainnet" : "devnet", payer: mainnet ? body.wallet : null, sourceMint: mainnet ? body.sourceMint ?? null : null } });
    return Response.json(paymentResponse(intent, config), { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("Could not store SOL payment intent", error);
    return Response.json({ error: "Could not prepare payment. Please try again shortly." }, { status: 503 });
  }
}
