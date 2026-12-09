import { getSessionOrError } from "@/lib/api-auth";
import { rateLimit, rateLimitResponse } from "@/lib/rate-limit";
import { walletTokens } from "@/lib/token-payments";

export async function GET(request: Request) {
  const { session, error } = await getSessionOrError(request);
  if (error) return error;
  if (session.user.role !== "YOUTUBER") return Response.json({ error: "Only creators can view payment tokens" }, { status: 403 });
  const limit = await rateLimit(`billing-wallet:${session.user.id}`, "billing");
  if (!limit.success) return rateLimitResponse(limit);
  try {
    const wallet = new URL(request.url).searchParams.get("wallet") ?? "";
    return Response.json(await walletTokens(wallet), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "Wallet tokens are unavailable" }, { status: 503 });
  }
}
