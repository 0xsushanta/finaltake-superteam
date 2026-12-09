"use client";

import { useState } from "react";
import { authClient } from "@/lib/auth-client";
import Button from "@/components/ui/Button";

export default function ReconnectGoogleButton() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function reconnect() {
    setError("");
    setLoading(true);
    try {
      const result = await authClient.linkSocial({
        provider: "google",
        callbackURL: "/settings",
        errorCallbackURL: "/settings",
        additionalParams: { prompt: "select_account consent" },
      });
      if (result.error) {
        setError(result.error.message || "Could not connect Google");
        setLoading(false);
      }
    } catch {
      setError("Could not connect Google. Try again.");
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col items-end gap-2">
      <Button type="button" size="sm" onClick={reconnect} disabled={loading}>
        {loading ? "Connecting…" : "Reconnect Google"}
      </Button>
      {error && (
        <p role="alert" className="text-xs text-danger-ink">
          {error}
        </p>
      )}
    </div>
  );
}
