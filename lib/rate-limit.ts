import { Ratelimit } from "@upstash/ratelimit";
import { NextResponse } from "next/server";
import { redis } from "@/lib/redis";

const limiters = {
  general: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(60, "60 s"),
    prefix: "rl:general",
  }),
  strict: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, "60 s"),
    prefix: "rl:strict",
  }),
  upload: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "60 s"),
    prefix: "rl:upload",
  }),
  invite: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(5, "1 h"),
    prefix: "rl:invite",
  }),
  billing: new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(10, "60 s"),
    prefix: "rl:billing",
  }),
};

type Tier = keyof typeof limiters;

export function getClientIp(request: Request): string {
  const headers = new Headers(request.headers);
  return (
    headers.get("cf-connecting-ip") ??
    headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    headers.get("x-real-ip") ??
    "anonymous"
  );
}

export async function rateLimit(identifier: string, tier: Tier = "general") {
  try {
    return await limiters[tier].limit(identifier);
  } catch {
    if (tier === "invite" || tier === "billing") {
      return { success: false, unavailable: true, tier, limit: tier === "invite" ? 5 : 10, remaining: 0, reset: Date.now() + 60_000, pending: Promise.resolve() };
    }
    // Upstash can be temporarily unreachable. Uploads are authenticated and
    // validated server-side, so fail open rather than blocking the product.
    console.warn(`[rate-limit] ${tier} limiter unavailable; allowing request`);
    return {
      success: true,
      limit: 0,
      remaining: 0,
      reset: Date.now() + 60_000,
      pending: Promise.resolve(),
    };
  }
}

export function rateLimitResponse(result: Awaited<ReturnType<typeof rateLimit>>) {
  if ("unavailable" in result) {
    return NextResponse.json({ error: result.tier === "billing" ? "Payment service is temporarily unavailable" : "Invitation service is temporarily unavailable" }, { status: 503 });
  }
  return NextResponse.json(
    { error: "Too many requests" },
    {
      status: 429,
      headers: {
        "Retry-After": String(Math.ceil((result.reset - Date.now()) / 1000)),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": String(result.remaining),
      },
    },
  );
}
