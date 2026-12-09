import { getSessionOrError } from "@/lib/api-auth";
import { prisma } from "@/lib/database";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { buildTokenPayment, mainnetConfig } from "@/lib/token-payments";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can build payments" }, { status: 403 });
  const limit = await rateLimit(`billing-build:${session.user.id}`, "billing");
  if (!limit.success) return rateLimitResponse(limit);
  const { id } = await context.params;
  const intent = await prisma.paymentIntent.findFirst({ where: { id, userId: session.user.id, network: "mainnet" } });
  if (!intent) return Response.json({ error: "Payment request not found" }, { status: 404 });
  if (intent.paidAt || Date.now() >= intent.expiresAt.getTime() || !intent.payer || !intent.sourceMint || !intent.amountLamports) return Response.json({ error: "Payment request expired or completed" }, { status: 409 });
  try {
    const { recipient } = mainnetConfig();
    const built = await buildTokenPayment({ wallet: intent.payer, mint: intent.sourceMint, amountLamports: intent.amountLamports, reference: intent.reference, recipient });
    await prisma.paymentIntent.update({ where: { id }, data: { sourceAmount: built.sourceAmount, quoteExpiresAt: built.expiresAt, messageHash: built.messageHash } });
    return Response.json({ transaction: built.transaction, expiresAt: built.expiresAt, feeLamports: built.feeLamports, sourceAmount: built.sourceAmount.toString(), priceImpactPct: built.priceImpactPct, slippageBps: built.slippageBps, amountLamports: intent.amountLamports.toString(), recipient, network: "mainnet" }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Could not build payment" }, { status: 400 });
  }
}
