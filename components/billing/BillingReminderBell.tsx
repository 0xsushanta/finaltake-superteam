"use client";

import { Bell } from "lucide-react";
import { Button } from "@ui-sdk/react/button";
import { Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "@ui-sdk/react/popover";
import { formatBillingDate, renewalStartsAt } from "@/lib/billing-renewal";
import { useBillingClock } from "@/components/billing/useBillingClock";

export default function BillingReminderBell({ accessUntil, initialNow }: { accessUntil: string; initialNow: number }) {
  const now = useBillingClock(accessUntil, initialNow);
  const expiresAt = new Date(accessUntil).getTime();
  if (now < renewalStartsAt(accessUntil)) return null;

  const expired = now >= expiresAt;
  return <Popover>
    <PopoverTrigger aria-label="Renewal reminder" className="relative rounded-lg p-2 text-soft-ink transition hover:bg-panel hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
      <Bell className="h-4 w-4" aria-hidden="true" />
      <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-brand" aria-hidden="true" />
    </PopoverTrigger>
    <PopoverContent align="end" sideOffset={8} className="z-50 w-[min(20rem,calc(100vw-2rem))] rounded-xl border border-stroke bg-panel p-4 text-sm text-ink shadow-xl">
      <PopoverTitle className="font-display text-base font-semibold">{expired ? "Creator access expired" : "Creator access expires soon"}</PopoverTitle>
      <p className="mt-2 text-soft-ink">{expired ? "Access expired" : "Access expires"} {formatBillingDate(accessUntil)}. Buy another month to {expired ? "restore" : "keep"} access.</p>
      <Button render={<a href="/billing" />} className="billing-primary-button mt-4 w-full">Buy another month</Button>
    </PopoverContent>
  </Popover>;
}
