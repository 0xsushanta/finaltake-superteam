"use client";

import { useEffect, useState } from "react";
import { renewalStartsAt } from "@/lib/billing-renewal";

export function useBillingClock(accessUntil: string, initialNow: number) {
  const [now, setNow] = useState(initialNow);

  useEffect(() => {
    const endsAt = new Date(accessUntil).getTime();
    const nextBoundary = [renewalStartsAt(accessUntil), endsAt].find((time) => time > now);
    if (!nextBoundary) return;
    const current = Date.now();
    if (current >= nextBoundary) {
      setNow(current);
      return;
    }
    const timer = window.setTimeout(() => setNow(Date.now()), Math.min(nextBoundary - current, 2_147_483_647));
    return () => window.clearTimeout(timer);
  }, [accessUntil, now]);

  return now;
}
