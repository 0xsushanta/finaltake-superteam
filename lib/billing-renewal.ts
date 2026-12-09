export const RENEWAL_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;

export function renewalStartsAt(accessUntil: Date | string) {
  return new Date(accessUntil).getTime() - RENEWAL_WINDOW_MS;
}

export function formatBillingDate(value: Date | string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "UTC",
    timeZoneName: "short",
  }).format(new Date(value));
}
