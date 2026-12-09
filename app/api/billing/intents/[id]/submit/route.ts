import { getSessionOrError } from "@/lib/api-auth";
import { prisma } from "@/lib/database";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { mainnetConfig, signedMessageHash, verifyMainnet } from "@/lib/token-payments";

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can submit payments" }, { status: 403 });
  const limit = await rateLimit(`billing-submit:${session.user.id}`, "billing");
  if (!limit.success) return rateLimitResponse(limit);
  const { id } = await context.params;
  const intent = await prisma.paymentIntent.findFirst({ where: { id, userId: session.user.id, network: "mainnet" } });
  if (!intent || !intent.messageHash || !intent.quoteExpiresAt || !intent.payer) return Response.json({ error: "Payment transaction not found" }, { status: 404 });
  if (intent.paidAt || Date.now() >= intent.quoteExpiresAt.getTime() || Date.now() >= intent.expiresAt.getTime()) return Response.json({ error: "Payment quote expired or completed" }, { status: 409 });
  try {
    const body = await request.json() as { transaction?: string };
    if (typeof body.transaction !== "string" || body.transaction.length > 12_000) return Response.json({ error: "Invalid signed transaction" }, { status: 400 });
    const signed = signedMessageHash(body.transaction);
    if (signed.hash !== intent.messageHash || signed.transaction.message.staticAccountKeys[0]?.toBase58() !== intent.payer) return Response.json({ error: "Signed transaction does not match the payment request" }, { status: 409 });
    const { connection, rpcUrl } = mainnetConfig();
    await verifyMainnet(connection, rpcUrl);
    const simulation = await connection.simulateTransaction(signed.transaction, { sigVerify: true, commitment: "confirmed" });
    if (simulation.value.err) return Response.json({ error: "Signed payment simulation failed" }, { status: 400 });
    const signature = await connection.sendRawTransaction(signed.transaction.serialize(), { skipPreflight: false, maxRetries: 2 });
    return Response.json({ signature, status: "submitted" }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({ error: "Payment submission is unavailable; check payment status before retrying" }, { status: 503 });
  }
}
