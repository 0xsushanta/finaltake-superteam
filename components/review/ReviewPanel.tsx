"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle, RotateCcw } from "lucide-react";
import Button from "@/components/ui/Button";
import { useReviewProject } from "@/hooks/use-projects";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Textarea } from "@ui-sdk/react/textarea";

export default function ReviewPanel({
  projectId,
  videoId,
}: {
  projectId: string;
  videoId: string;
}) {
  const router = useRouter();
  const { mutateAsync: reviewProject, isPending } = useReviewProject(projectId);
  const [note, setNote] = useState("");
  const [error, setError] = useState("");

  async function handleReview(approved: boolean) {
    setError("");

    try {
      await reviewProject({
        approved,
        note: note || undefined,
        videoId,
      });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit review");
    }
  }

  return (
    <div className="surface-card p-5">
      <h3 className="mb-4 font-display text-base font-semibold text-ink">Review the cut</h3>

      <Field className="mb-4 space-y-1.5">
        <FieldLabel className="block text-sm font-medium text-ink">
          Feedback <span className="text-muted-ink">(optional)</span>
        </FieldLabel>
        <Textarea
          rows={3}
          value={note}
          onValueChange={setNote}
          className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
          placeholder="Notes for the editor..."
        />
      </Field>

      <div className="flex gap-3">
        <Button
          onClick={() => handleReview(true)}
          disabled={isPending}
          className="flex-1"
          data-agent-confirm="Approves the current cut for publishing"
        >
          <CheckCircle className="h-4 w-4" />
          Approve
        </Button>
        <Button
          variant="secondary"
          onClick={() => handleReview(false)}
          disabled={isPending}
          className="flex-1"
          data-agent-confirm="Requests another revision of the current cut"
        >
          <RotateCcw className="h-4 w-4" />
          Request revision
        </Button>
      </div>
      {error && <p className="mt-3 text-xs text-danger">{error}</p>}
    </div>
  );
}
