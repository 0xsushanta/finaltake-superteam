"use client";

import { useEffect, useRef, useState } from "react";
import Button from "@/components/ui/Button";
import { useRouter } from "next/navigation";
import { postJson } from "@/lib/api-client";

export default function InviteAcceptance({
  token,
  initialError,
}: {
  token: string;
  initialError: string | null;
}) {
  const router = useRouter();
  const [error, setError] = useState(initialError || "");
  const started = useRef(false);

  useEffect(() => {
    if (initialError || started.current) return;
    started.current = true;
    postJson<{ id: string }>(
      `/api/invitations/${encodeURIComponent(token)}/accept`,
    )
      .then(() => router.replace("/dashboard"))
      .catch((reason) => {
        setError(
          reason instanceof Error
            ? reason.message
            : "Unable to accept invitation",
        );
      });
  }, [initialError, router, token]);

  if (!error)
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-lg items-center justify-center text-center">
        <p className="text-sm text-soft-ink">Joining the project…</p>
      </main>
    );
  return (
    <main className="mx-auto max-w-lg py-16 text-center">
      <h1 className="font-display text-3xl font-semibold text-ink">
        Invitation unavailable
      </h1>
      <p className="mt-3 text-sm text-danger-ink">{error}</p>
      <Button href="/dashboard" size="sm" className="mt-6">
        Go to dashboard
      </Button>
    </main>
  );
}
