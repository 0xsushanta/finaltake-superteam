"use client";

import { useState } from "react";
import Button from "@/components/ui/Button";
import { useInviteEditor } from "@/hooks/use-projects";
import { Input } from "@ui-sdk/react/input";

export default function InviteEditor({ projectId }: { projectId: string }) {
  const { mutateAsync: inviteEditor, isPending } = useInviteEditor(projectId);
  const [inviteUrl, setInviteUrl] = useState("");
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function createLink() {
    setError("");
    setCopied(false);
    try {
      const invitation = await inviteEditor();
      setInviteUrl(invitation.url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to create invitation link",
      );
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setError("");
    } catch {
      setError("Could not copy the link. Select and copy it manually.");
    }
  }

  return (
    <div className="space-y-4">
      <p className="max-w-xl text-sm leading-6 text-soft-ink">
        Create a link to share with your editor. They can sign up or sign in to
        join this project.
      </p>
      {!inviteUrl ? (
        <Button
          type="button"
          size="sm"
          onClick={createLink}
          disabled={isPending}
          data-agent-confirm="Creates a single-use editor invitation link"
        >
          {isPending ? "Creating link…" : "Create link"}
        </Button>
      ) : (
        <div className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row">
            <Input
              aria-label="Editor invitation link"
              readOnly
              value={inviteUrl}
              className="min-w-0 flex-1 rounded-xl border border-stroke bg-panel px-3 py-2 text-sm text-soft-ink outline-none"
            />
            <Button type="button" size="sm" onClick={copyInvite}>
              {copied ? "Copied" : "Copy link"}
            </Button>
          </div>
          <p className="text-xs text-muted-ink">
            Share this link with your editor. It works once and has no time limit.
          </p>
        </div>
      )}
      {error && (
        <p className="text-xs text-danger-ink" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
