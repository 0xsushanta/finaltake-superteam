"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { useProjectChat, type Comment } from "@/hooks/use-comments";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Textarea } from "@ui-sdk/react/textarea";
import Button from "@/components/ui/Button";
import { Button as UiButton } from "@ui-sdk/react/button";
import { Flow } from "@/components/ui/Flow";

export default function CommentThread({
  projectId,
  comments: initialComments,
  hasOlder = false,
}: {
  projectId: string;
  comments: Comment[];
  hasOlder?: boolean;
}) {
  const { comments, status, sendComment, hasOlder: canLoadOlder, loadingOlder, loadOlder } = useProjectChat(
    projectId,
    initialComments,
    hasOlder,
  );
  const [isPending, setIsPending] = useState(false);
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const logRef = useRef<HTMLDivElement>(null);
  const nearBottomRef = useRef(true);

  useEffect(() => {
    const log = logRef.current;
    if (log && nearBottomRef.current) log.scrollTop = log.scrollHeight;
  }, [comments.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || isPending || status !== "online") return;
    setError("");

    try {
      setIsPending(true);
      await sendComment({ body: body.trim() });
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to post comment");
    } finally {
      setIsPending(false);
    }
  }

  function formatTime(seconds: number) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  return (
    <section
      className="surface-card overflow-hidden"
      aria-labelledby="project-chat-title"
    >
      <div className="flex items-center justify-between gap-4 px-5 pb-4 pt-5">
        <div className="flex items-baseline gap-2">
          <h3
            id="project-chat-title"
            className="font-display text-base font-semibold leading-none text-ink"
          >
            Project chat
          </h3>
          <span
            className="text-xs tabular-nums text-muted-ink"
            aria-label={`${comments.length} messages`}
          >
            <Flow value={comments.length} />
          </span>
        </div>
        <span
          role="status"
          className={`inline-flex shrink-0 items-center gap-1.5 text-xs font-medium ${status === "online" ? "text-signal-ink" : "text-muted-ink"}`}
        >
          <span
            aria-hidden="true"
            className={`h-1.5 w-1.5 rounded-full ${status === "online" ? "bg-signal-ink" : "bg-muted-ink"}`}
          />
          {status === "online"
            ? "Live"
            : status === "connecting"
              ? "Connecting"
              : "Reconnecting"}
        </span>
      </div>

      <div
        ref={logRef}
        role="log"
        aria-label="Project messages"
        aria-relevant="additions text"
        onScroll={(event) => {
          const log = event.currentTarget;
          nearBottomRef.current =
            log.scrollHeight - log.scrollTop - log.clientHeight < 48;
        }}
        className={`max-h-80 overflow-y-auto overscroll-contain px-5 pb-5 ${comments.length ? "space-y-5" : "pt-5"}`}
      >
        {canLoadOlder && (
          <UiButton
            type="button"
            className="text-xs font-medium text-brand hover:underline disabled:opacity-50"
            disabled={loadingOlder}
            onClick={() => void loadOlder().catch(() => setError("Could not load older messages."))}
          >
            {loadingOlder ? "Loading messages…" : "Load older messages"}
          </UiButton>
        )}
        {comments.length === 0 ? (
          <p className="py-5 text-sm leading-[1.45] text-muted-ink">
            Ask a question or share a project update.
          </p>
        ) : (
          comments.map((c) => (
            <div key={c.id} className="flex gap-3">
              {c.author.image ? (
                <img
                  src={c.author.image}
                  alt=""
                  className="h-8 w-8 shrink-0 rounded-full object-cover"
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-panel text-[0.7rem] font-semibold text-soft-ink"
                >
                  {c.author.name.charAt(0).toUpperCase()}
                </div>
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline gap-2">
                  <span className="text-[13px] font-semibold leading-none text-ink">
                    {c.author.name}
                  </span>
                  {c.timestamp != null && (
                    <span className="rounded-md bg-panel px-1.5 py-0.5 text-[11px] tabular-nums text-muted-ink">
                      {formatTime(c.timestamp)}
                    </span>
                  )}
                </div>
                <p className="mt-1 whitespace-pre-wrap break-words text-[13px] leading-[1.5] text-soft-ink">
                  {c.body}
                </p>
              </div>
            </div>
          ))
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="border-t border-stroke/70 px-4 py-4"
      >
        <div className="flex items-end gap-2">
          <Field name="message" className="min-w-0 flex-1">
            <FieldLabel className="sr-only">Message</FieldLabel>
            <Textarea
              autoResize
              rows={1}
              maxLength={5000}
              value={body}
              onValueChange={(value) => {
                setBody(value);
                if (error) setError("");
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  if (body.trim() && !isPending && status === "online")
                    event.currentTarget.form?.requestSubmit();
                }
              }}
              placeholder="Write a message…"
              className="block min-h-11 max-h-32 w-full resize-none rounded-xl border border-muted-ink/70 bg-panel px-3.5 py-3 text-[13px] leading-[1.45] text-ink outline-none placeholder:text-muted-ink focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </Field>
          <Button
            type="submit"
            variant="accent"
            disabled={isPending || !body.trim() || status !== "online"}
            loading={isPending}
            size="md"
            className="min-w-20 shrink-0"
            aria-label={isPending ? "Sending message" : undefined}
            data-agent-confirm="Sends this message to the project"
          >
            Send <Send aria-hidden="true" className="h-3.5 w-3.5" />
          </Button>
        </div>
        <div className="mt-2 px-1 text-xs text-muted-ink">
          <span>Each message disappears after 12 hours.</span>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-xs text-danger">
            {error}
          </p>
        )}
      </form>
    </section>
  );
}
