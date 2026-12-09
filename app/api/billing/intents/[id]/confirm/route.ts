import { getSessionOrError } from "@/lib/api-auth";
import { addBillingMonth, paymentConfig, TRIAL_MS } from "@/lib/creator-billing";
import { prisma } from "@/lib/database";
import { findFinalizedPayment, findFinalizedSolPayment } from "@/lib/solana-payment";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { mainnetConfig, verifyMainnet } from "@/lib/token-payments";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can confirm payments" }, { status: 403 });
  const limit = await rateLimit(`billing-confirm:${session.user.id}`, "general");
  if (!limit.success) return rateLimitResponse(limit);
  const { id } = await context.params;
  const intent = await prisma.paymentIntent.findFirst({ where: { id, userId: session.user.id } });
  if (!intent) return Response.json({ error: "Payment request not found" }, { status: 404 });
  if (intent.paidAt) return Response.json({ paid: true, accessUntil: intent.coverageEndsAt });
  if (intent.network === "mainnet") {
    const paymentLimit = await rateLimit(`billing-mainnet-confirm:${session.user.id}`, "billing");
    if (!paymentLimit.success) return rateLimitResponse(paymentLimit);
  }
  try {
    const mainnet = intent.network === "mainnet" ? mainnetConfig() : null;
    if (mainnet) await verifyMainnet(mainnet.connection, mainnet.rpcUrl);
    const config = mainnet ? { ...mainnet, mints: { USDC: "", USDT: "" } } : paymentConfig();
    if (intent.token !== "SOL" && config.mints[intent.token as keyof typeof config.mints] !== intent.mint) return Response.json({ error: "Token configuration changed. Contact support." }, { status: 409 });
    if (intent.token === "SOL" && !intent.amountLamports) return Response.json({ error: "Invalid payment request" }, { status: 409 });
    const signature = intent.token === "SOL" ? await findFinalizedSolPayment({ rpcUrl: config.rpcUrl, recipient: config.recipient, amountLamports: intent.amountLamports!, reference: intent.reference, createdAt: intent.createdAt, expiresAt: intent.expiresAt, payer: intent.payer ?? undefined }) : await findFinalizedPayment({ rpcUrl: config.rpcUrl, recipient: config.recipient, mint: intent.mint!, reference: intent.reference, createdAt: intent.createdAt, expiresAt: intent.expiresAt });
    if (!signature) return Response.json({ paid: false, status: "waiting" }, { status: 202 });
    const result = await prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; createdAt: Date }>>`SELECT id, "createdAt" FROM "User" WHERE id = ${session.user.id} FOR UPDATE`;
      const user = rows[0];
      if (!user) throw new Error("User missing");
      const current = await tx.paymentIntent.findUniqueOrThrow({ where: { id } });
      if (current.paidAt) return current;
      const latest = await tx.paymentIntent.findFirst({ where: { userId: session.user.id, paidAt: { not: null } }, orderBy: { coverageEndsAt: "desc" } });
      const now = new Date();
      const start = new Date(Math.max(now.getTime(), user.createdAt.getTime() + TRIAL_MS, latest?.coverageEndsAt?.getTime() ?? 0));
      return tx.paymentIntent.update({ where: { id }, data: { signature, paidAt: now, coverageEndsAt: addBillingMonth(start) } });
    });
    return Response.json({ paid: true, accessUntil: result.coverageEndsAt });
  } catch {
    console.error("Payment confirmation failed");
    return Response.json({ error: "Could not confirm payment. Please retry." }, { status: 503 });
  }
}
