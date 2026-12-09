import type { Metadata } from "next";
import Brand from "@/components/Brand";
import RecipientSetup from "@/components/billing/RecipientSetup";

export const metadata: Metadata = { title: "Receiving account setup" };

export default function PaymentSetupPage() {
  return (
    <main className="mx-auto min-h-screen max-w-2xl px-4 py-10 sm:px-6">
      <Brand />
      <div className="mt-12 space-y-3">
        <h1 className="font-display text-3xl font-semibold text-ink">Set up payment accounts</h1>
        <p className="text-sm leading-6 text-soft-ink">The recipient wallet can create its USDC and Umbra dUSDT receiving accounts once on Solana devnet. This transaction moves no tokens.</p>
      </div>
      <RecipientSetup />
    </main>
  );
}
