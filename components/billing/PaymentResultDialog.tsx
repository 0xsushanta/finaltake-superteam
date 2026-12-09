"use client";

import { Dialog, DialogBackdrop, DialogClose, DialogContent, DialogDescription, DialogTitle } from "@ui-sdk/react/dialog";

export type PaymentResult = { kind: "success" | "failure" | "uncertain"; detail: string };

export default function PaymentResultDialog({ result, onClose }: { result: PaymentResult | null; onClose: () => void }) {
  const title = result?.kind === "success" ? "Payment confirmed" : result?.kind === "uncertain" ? "Payment status unknown" : "Payment did not go through";
  const action = result?.kind === "success" ? "View billing" : result?.kind === "uncertain" ? "Check payment" : "Try again";

  return <Dialog open={Boolean(result)} onOpenChange={(open) => { if (!open) onClose(); }}>
    <DialogBackdrop className="billing-result-backdrop" />
    <DialogContent className="billing-result-content">
      <DialogTitle className="font-display text-xl font-semibold tracking-tight text-ink">{title}</DialogTitle>
      <DialogDescription className="mt-2 text-sm leading-6 text-soft-ink">{result?.detail}</DialogDescription>
      <DialogClose className="billing-primary-button mt-6 w-full">{action}</DialogClose>
    </DialogContent>
  </Dialog>;
}
