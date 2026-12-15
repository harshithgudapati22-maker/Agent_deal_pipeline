"use client";
// Popups for notes and next steps: Add note, Set next step, Done (then "What's next?"), Reschedule.
import { useState } from "react";
import type { UseFormReturn } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { addNote, completeNextStep, rescheduleNextStep, setNextStep } from "@/lib/actions/deals";
import type { DealLite } from "@/lib/deal-view";
import { dueText, formatDate } from "@/lib/rules/format";
import { addDaysET } from "@/lib/rules/time";
import { nextStepSchema, noteSchema, rescheduleSchema } from "@/lib/validation";
import { ActionDialog, Field, inputClass, useActionForm } from "./form-bits";

export type DialogProps = {
  deal: DealLite;
  today: string;
  onClose: () => void;
};

function where(deal: DealLite) {
  return `${deal.address}, ${deal.city}`;
}

export function NoteDialog({ deal, onClose }: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(noteSchema, { body: "" }, (v) => addNote(deal.id, v), onClose);
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && onClose()} title="Add note" description={where(deal)} formId="note-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Add note">
      <Field label="Note" htmlFor="note-body" error={e.body?.message}>
        <Textarea id="note-body" rows={5} maxLength={2000} autoFocus {...form.register("body")} />
      </Field>
    </ActionDialog>
  );
}

/** The text + date pair used by several popups. */
export function StepFields({
  form,
  today,
  idPrefix,
}: {
  form: UseFormReturn<{ text: string; due: string }>;
  today: string;
  idPrefix: string;
}) {
  const e = form.formState.errors;
  return (
    <>
      <Field label="Next step" htmlFor={`${idPrefix}-text`} error={e.text?.message}>
        <Input id={`${idPrefix}-text`} className={inputClass} maxLength={200} {...form.register("text")} />
      </Field>
      <Field label="Due" htmlFor={`${idPrefix}-due`} error={e.due?.message}>
        <Input id={`${idPrefix}-due`} type="date" min={today} className={inputClass} {...form.register("due")} />
      </Field>
    </>
  );
}

export function NextStepDialog({ deal, today, onClose }: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(
    nextStepSchema,
    { text: "", due: addDaysET(today, 1) },
    (v) => setNextStep(deal.id, v),
    onClose,
  );
  return (
    <ActionDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Set next step"
      description={
        deal.nextStepText ? `${where(deal)} · replaces “${deal.nextStepText}”` : where(deal)
      }
      formId="step-form"
      onSubmit={onSubmit}
      pending={pending}
      error={form.formState.errors.root?.message}
    >
      <p className="text-sm text-ink-2">
        The one thing you&apos;ll do next on this deal, and when. On that day it shows under Due today in the Daily Brief.
        If the date passes, the deal turns red as Overdue.
      </p>
      <StepFields form={form} today={today} idPrefix="step" />
    </ActionDialog>
  );
}

/** Done, then "What's next?": Save next step, or Skip for now (leaves "No next step"). */
export function DoneDialog({ deal, today, onClose }: DialogProps) {
  const [skipping, setSkipping] = useState(false);
  const { form, onSubmit, pending } = useActionForm(
    nextStepSchema,
    { text: "", due: addDaysET(today, 1) },
    (v) => completeNextStep(deal.id, { next: v }),
    onClose,
  );

  async function skip() {
    setSkipping(true);
    const result = await completeNextStep(deal.id, {});
    setSkipping(false);
    if (result.ok) {
      toast.success(result.message);
      onClose();
    } else form.setError("root", { message: result.error });
  }

  return (
    <ActionDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title="Done. What's next?"
      description={where(deal)}
      formId="done-form"
      onSubmit={onSubmit}
      pending={pending || skipping}
      error={form.formState.errors.root?.message}
      submitLabel="Save next step"
      footerExtra={
        <Button type="button" variant="ghost" className="mr-auto h-10" disabled={pending || skipping} onClick={skip}>
          Skip for now
        </Button>
      }
    >
      <p className="rounded-lg bg-secondary px-3 py-2 text-sm">
        Finished: <span className="font-semibold">{deal.nextStepText}</span>
        {deal.nextStepDue && <span className="text-ink-2"> · {dueText(deal.nextStepDue, today)}</span>}
      </p>
      <StepFields form={form} today={today} idPrefix="done" />
    </ActionDialog>
  );
}

export function RescheduleDialog({ deal, today, onClose }: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(
    rescheduleSchema,
    { due: addDaysET(today, 1), reason: "" },
    (v) => rescheduleNextStep(deal.id, v),
    onClose,
  );
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && onClose()} title="Reschedule next step" description={where(deal)} formId="resched-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Reschedule">
      <p className="rounded-lg bg-secondary px-3 py-2 text-sm">
        <span className="font-semibold">{deal.nextStepText}</span>
        {deal.nextStepDue && <span className="text-ink-2"> · was due {formatDate(deal.nextStepDue)}</span>}
      </p>
      <Field label="New date" htmlFor="resched-due" error={e.due?.message}>
        <Input id="resched-due" type="date" min={today} className={inputClass} {...form.register("due")} />
      </Field>
      <Field label="Reason" htmlFor="resched-reason" error={e.reason?.message}>
        <Input id="resched-reason" className={inputClass} maxLength={300} placeholder="Seller asked to talk Friday" {...form.register("reason")} />
      </Field>
    </ActionDialog>
  );
}
