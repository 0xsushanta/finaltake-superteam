import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { creatorBilling } from "@/lib/creator-billing";
import BillingNetworkCheckout from "@/components/billing/BillingNetworkCheckout";

export default async function BillingPage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/login");
  if ((session.user as typeof session.user & { role: string }).role !== "YOUTUBER") redirect("/dashboard");
  const billing = await creatorBilling(session.user.id);
  return <BillingNetworkCheckout accessUntil={billing.accessUntil.toISOString()} paidAt={billing.paidAt?.toISOString() ?? null} trialEnd={billing.trialEnd.toISOString()} initialNow={Date.now()} />;
}
