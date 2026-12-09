"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import { useCreateProject } from "@/hooks/use-projects";
import { Field, FieldLabel } from "@ui-sdk/react/field";
import { Input } from "@ui-sdk/react/input";
import { Textarea } from "@ui-sdk/react/textarea";
import { DateInput } from "@ui-sdk/react/date-input";

export default function NewProjectPage() {
  const router = useRouter();
  const { mutateAsync: createProject, isPending } = useCreateProject();
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");

    try {
      const project = await createProject({
        title,
        description: description || undefined,
        deadline: deadline ? new Date(deadline).toISOString() : undefined,
      });
      router.push(`/projects/${project.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create project");
    }
  }

  return (
    <div className="mx-auto max-w-lg">
      <h1 className="mb-6 font-display text-3xl font-semibold text-ink">
        New project
      </h1>

      <form onSubmit={handleSubmit} className="surface-card space-y-5 p-6">
        {error && (
          <div className="rounded-lg border border-danger-stroke bg-danger-soft px-4 py-3 text-sm text-danger-ink" role="alert">
            {error}
          </div>
        )}

        <Field name="title" className="space-y-1.5">
          <FieldLabel className="block text-sm font-medium text-ink">Project title</FieldLabel>
          <Input
            type="text"
            required
            maxLength={200}
            value={title}
            onValueChange={setTitle}
            className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            placeholder="Episode 08"
          />
        </Field>

        <Field name="description" className="space-y-1.5">
          <FieldLabel className="block text-sm font-medium text-ink">Description <span className="text-muted-ink">(optional)</span></FieldLabel>
          <Textarea
            rows={3}
            maxLength={2000}
            value={description}
            onValueChange={setDescription}
            className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20"
            placeholder="What should your editor know?"
          />
        </Field>

        <Field name="deadline" className="space-y-1.5">
          <FieldLabel className="block text-sm font-medium text-ink">Deadline <span className="text-muted-ink">(optional)</span></FieldLabel>
          <DateInput value={deadline || null} onValueChange={(next) => setDeadline(next ?? "")} className="w-full rounded-xl border border-stroke bg-surface px-4 py-2.5 text-sm text-ink" />
        </Field>

        <Button type="submit" fullWidth disabled={isPending}>
          {isPending ? "Creating…" : "Create project"}
        </Button>
      </form>
    </div>
  );
}
