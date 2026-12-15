"use server";
// Everyday deal actions (SPEC Section 8). Each one: user + permission, Zod, rule check,
// one transaction for the change and its history row, revalidate.
import { isOpen } from "@/lib/rules/stages";
import { todayET } from "@/lib/rules/time";
import {
  editFieldSchema,
  holdSchema,
  nextStepSchema,
  noteSchema,
  rescheduleSchema,
  snoozeSchema,
} from "@/lib/validation";
import {
  ActionError,
  addEvent,
  parse,
  toast,
  updateDeal,
  withDeal,
  writeNextStep,
  type ActionResult,
  type DealContext,
} from "./run";
import { applyFieldEdit } from "./edit-field";

function requireOpen(ctx: DealContext) {
  if (!isOpen(ctx.deal.stage)) throw new ActionError("This deal is closed or dead. You can only add a note.");
}

function requireNotPast(date: string, now: Date, label: string) {
  if (date < todayET(now)) throw new ActionError(`${label} can't be before today.`);
}

function requireFuture(date: string, now: Date, label: string) {
  if (date <= todayET(now)) throw new ActionError(`${label} must be after today.`);
}

export async function addNote(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    const { body } = parse(noteSchema, input);
    await addEvent(ctx, { dealId, type: "note", body });
    return toast("Note added", ctx);
  });
}

export async function setNextStep(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    const { text, due } = parse(nextStepSchema, input);
    requireNotPast(due, ctx.now, "The due date");
    await writeNextStep(ctx, text, due);
    return toast("Next step set", ctx);
  });
}

/** "Done", then optionally the next step (Skip for now leaves "No next step"). */
export async function completeNextStep(dealId: string, input: { next?: unknown }): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    if (!ctx.deal.nextStepText) throw new ActionError("This deal has no next step to finish.");
    const next = input.next ? parse(nextStepSchema, input.next) : null;
    if (next) requireNotPast(next.due, ctx.now, "The due date");

    await addEvent(ctx, { dealId, type: "next_step_done", body: ctx.deal.nextStepText });
    await updateDeal(ctx, { nextStepText: null, nextStepDue: null, nextStepAssignedBy: null });
    if (next) await writeNextStep(ctx, next.text, next.due);
    return toast("Done", ctx);
  });
}

export async function rescheduleNextStep(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    if (!ctx.deal.nextStepText) throw new ActionError("This deal has no next step to reschedule.");
    const { due, reason } = parse(rescheduleSchema, input);
    requireNotPast(due, ctx.now, "The new date");
    await updateDeal(ctx, { nextStepDue: due });
    await addEvent(ctx, { dealId, type: "next_step_rescheduled", body: ctx.deal.nextStepText, dueDate: due, reason });
    return toast("Rescheduled", ctx);
  });
}

export async function editDealField(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    const { field, value } = parse(editFieldSchema, input);
    const changed = await applyFieldEdit(ctx, field, value);
    return changed ? toast("Saved", ctx) : "No change";
  });
}

export async function putOnHold(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    const { reason, resume } = parse(holdSchema, input);
    requireFuture(resume, ctx.now, "The resume date");
    await updateDeal(ctx, {
      onHold: true,
      holdReason: reason,
      holdResume: resume,
      nextStepText: "Resume",
      nextStepDue: resume,
      nextStepAssignedBy: null,
    });
    await addEvent(ctx, { dealId, type: "hold_on", body: reason, dueDate: resume });
    return toast("On hold", ctx);
  });
}

export async function takeOffHold(dealId: string): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    if (!ctx.deal.onHold) throw new ActionError("This deal isn't on hold.");
    await updateDeal(ctx, { onHold: false, holdReason: null, holdResume: null });
    await addEvent(ctx, { dealId, type: "hold_off" });
    return toast("Off hold", ctx);
  });
}

export async function snoozeAlerts(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    requireOpen(ctx);
    const { until, reason } = parse(snoozeSchema, input);
    requireFuture(until, ctx.now, "The snooze date");
    await updateDeal(ctx, { snoozeUntil: until, snoozeReason: reason });
    await addEvent(ctx, { dealId, type: "alert_snoozed", body: reason, dueDate: until });
    return toast("Snoozed", ctx);
  });
}

export async function unsnooze(dealId: string): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    if (!ctx.deal.snoozeUntil) throw new ActionError("This deal isn't snoozed.");
    await updateDeal(ctx, { snoozeUntil: null, snoozeReason: null });
    await addEvent(ctx, { dealId, type: "alert_unsnoozed" });
    return toast("Unsnoozed", ctx);
  });
}

/** Agent only, on their own deal: acknowledge Priya's flag. */
export async function acknowledgeFlag(dealId: string): Promise<ActionResult> {
  return withDeal(
    dealId,
    async (ctx) => {
      if (!ctx.deal.flagAt || ctx.deal.flagAcknowledgedAt) throw new ActionError("There's no open flag on this deal.");
      await updateDeal(ctx, { flagAcknowledgedAt: ctx.now });
      await addEvent(ctx, { dealId, type: "flag_acknowledged" });
      return toast("Acknowledged", ctx);
    },
    { role: "agent" },
  );
}
