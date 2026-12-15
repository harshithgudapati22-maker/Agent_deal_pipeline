"use client";
// Popups for hold, snooze, flag, reassign, closing date, and the end-of-day note.
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { editDealField, putOnHold, snoozeAlerts } from "@/lib/actions/deals";
import { writeEodNote } from "@/lib/actions/eod";
import { flagDeal, reassignDeal } from "@/lib/actions/manager";
import { formatLongDate } from "@/lib/rules/format";
import { addDaysET } from "@/lib/rules/time";
import { dateField, eodSchema, flagSchema, holdSchema, reassignSchema, snoozeSchema } from "@/lib/validation";
import { z } from "zod";
import { ActionDialog, Field, inputClass, NativeSelect, useActionForm } from "./form-bits";
import type { DialogProps } from "./step-dialogs";

const where = (p: DialogProps) => `${p.deal.address}, ${p.deal.city}`;

export function HoldDialog(p: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(
    holdSchema,
    { reason: "", resume: addDaysET(p.today, 7) },
    (v) => putOnHold(p.deal.id, v),
    p.onClose,
  );
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && p.onClose()} title="Put on hold" description={`${where(p)} · pauses the stale clock`} formId="hold-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Put on hold">
      <Field label="Reason" htmlFor="hold-reason" error={e.reason?.message}>
        <Input id="hold-reason" className={inputClass} maxLength={300} placeholder="Seller waiting on probate" {...form.register("reason")} />
      </Field>
      <Field label="Resume on" htmlFor="hold-resume" error={e.resume?.message} hint="The next step becomes “Resume” on this date.">
        <Input id="hold-resume" type="date" min={addDaysET(p.today, 1)} className={inputClass} {...form.register("resume")} />
      </Field>
    </ActionDialog>
  );
}

export function SnoozeDialog(p: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(
    snoozeSchema,
    { until: addDaysET(p.today, 3), reason: "" },
    (v) => snoozeAlerts(p.deal.id, v),
    p.onClose,
  );
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && p.onClose()} title="Snooze alerts" description={`${where(p)} · hides Overdue, Stale and No next step until the date`} formId="snooze-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Snooze">
      <Field label="Snooze until" htmlFor="snooze-until" error={e.until?.message}>
        <Input id="snooze-until" type="date" min={addDaysET(p.today, 1)} className={inputClass} {...form.register("until")} />
      </Field>
      <Field label="Reason" htmlFor="snooze-reason" error={e.reason?.message}>
        <Input id="snooze-reason" className={inputClass} maxLength={300} placeholder="Waiting on investor decision" {...form.register("reason")} />
      </Field>
    </ActionDialog>
  );
}

export function FlagDialog(p: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(flagSchema, { note: "" }, (v) => flagDeal(p.deal.id, v), p.onClose);
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && p.onClose()} title="Flag as priority" description={p.deal.flagActive ? `${where(p)} · replaces the current flag` : where(p)} formId="flag-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Flag">
      <Field label="Note for the agent" htmlFor="flag-note" error={e.note?.message}>
        <Textarea id="flag-note" rows={3} maxLength={500} placeholder="Seller called the office. Follow up today." {...form.register("note")} />
      </Field>
    </ActionDialog>
  );
}

export function ReassignDialog(p: DialogProps & { agents: { id: string; name: string }[] }) {
  const others = p.agents.filter((a) => a.id !== p.deal.agentId);
  const { form, onSubmit, pending } = useActionForm(
    reassignSchema,
    { agentId: others[0]?.id ?? "", reason: "" },
    (v) => reassignDeal(p.deal.id, v),
    p.onClose,
  );
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && p.onClose()} title="Reassign deal" description={where(p)} formId="reassign-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Reassign">
      <Field label="Assign to" htmlFor="reassign-agent" error={e.agentId?.message}>
        <NativeSelect id="reassign-agent" {...form.register("agentId")}>
          {others.map((a) => (
            <option key={a.id} value={a.id}>
              {a.name}
            </option>
          ))}
        </NativeSelect>
      </Field>
      <Field label="Reason (optional)" htmlFor="reassign-reason">
        <Input id="reassign-reason" className={inputClass} maxLength={300} {...form.register("reason")} />
      </Field>
    </ActionDialog>
  );
}

const closeDateSchema = z.object({ value: dateField("Closing date") });

export function CloseDateDialog(p: DialogProps) {
  const { form, onSubmit, pending } = useActionForm(
    closeDateSchema,
    { value: p.deal.expectedCloseDate && p.deal.expectedCloseDate >= p.today ? p.deal.expectedCloseDate : addDaysET(p.today, 7) },
    (v) => editDealField(p.deal.id, { field: "expected_close_date", value: v.value }),
    p.onClose,
  );
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && p.onClose()} title="Update closing date" description={where(p)} formId="close-date-form" onSubmit={onSubmit} pending={pending} error={e.root?.message}>
      <Field label="Expected closing date" htmlFor="close-date" error={e.value?.message}>
        <Input id="close-date" type="date" className={inputClass} {...form.register("value")} />
      </Field>
    </ActionDialog>
  );
}

export function EodDialog({ workDate, onClose }: { workDate: string; onClose: () => void }) {
  const { form, onSubmit, pending } = useActionForm(eodSchema, { body: "", workDate }, (v) => writeEodNote(v), onClose);
  const e = form.formState.errors;
  return (
    <ActionDialog open onOpenChange={(o) => !o && onClose()} title="End-of-day note" description={formatLongDate(workDate)} formId="eod-form" onSubmit={onSubmit} pending={pending} error={e.root?.message} submitLabel="Save note">
      <Field label="What moved, what's stuck, what Priya should know" htmlFor="eod-body" error={e.body?.message}>
        <Textarea id="eod-body" rows={5} maxLength={2000} autoFocus {...form.register("body")} />
      </Field>
    </ActionDialog>
  );
}
