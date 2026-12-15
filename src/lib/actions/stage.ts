"use server";
// Moving a deal between stages, and reopening a dead deal (SPEC 3.2, 3.3, Section 8).
import { asc } from "drizzle-orm";
import { deals } from "@/lib/db/schema";
import { formatDate, moneyExact } from "@/lib/rules/format";
import { checkMove, GATE_FIELD_LABELS, isOpen, missingForMove, STAGE_LABELS, type Stage } from "@/lib/rules/stages";
import { addDaysET, todayET } from "@/lib/rules/time";
import { moveSchema } from "@/lib/validation";
import { applyFieldEdit } from "./edit-field";
import { nextDealId } from "./ids";
import { ActionError, addEvent, parse, toast, updateDeal, withDeal, writeNextStep, type ActionResult, type DealContext } from "./run";

type Move = ReturnType<typeof moveSchema.parse>;

/** Save the gate fields sent with the move. Offer/contract/closing go in the stage line. */
async function saveGateFields(ctx: DealContext, move: Move): Promise<string[]> {
  const line: string[] = [];
  if (move.arvEstimate !== null) await applyFieldEdit(ctx, "arv_estimate", String(move.arvEstimate));
  if (move.repairEstimate !== null) await applyFieldEdit(ctx, "repair_estimate", String(move.repairEstimate));

  const dealFields = [
    ["offerPrice", "offer_price", "Offer"],
    ["contractPrice", "contract_price", "Contract"],
    ["expectedCloseDate", "expected_close_date", "Closing"],
  ] as const;
  for (const [key, field, word] of dealFields) {
    const value = move[key];
    const old = ctx.deal[key];
    if (value === null || value === undefined || value === old) continue;
    if (old === null) await updateDeal(ctx, { [key]: value });
    else await applyFieldEdit(ctx, field, String(value)); // a changed value keeps old and new in history
    ctx.deal = { ...ctx.deal, [key]: value };
    line.push(`${word} ${typeof value === "number" ? moneyExact(value) : formatDate(value)}`);
  }
  return line;
}

export async function moveStage(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(dealId, async (ctx) => {
    const move = parse(moveSchema, input);
    const from = ctx.deal.stage;
    const to = move.to as Stage;
    const deadReason = move.deadReason === "Other" ? `Other: ${move.deadOther}` : move.deadReason ?? null;
    const problem = checkMove(from, to, to === "dead" ? deadReason : move.reason);
    if (problem) throw new ActionError(problem);
    if (move.nextStepDue && move.nextStepDue < todayET(ctx.now)) {
      throw new ActionError("The due date can't be before today.");
    }

    const fieldLine = await saveGateFields(ctx, move);
    const property = { ...ctx.property, arvEstimate: move.arvEstimate ?? ctx.property.arvEstimate, repairEstimate: move.repairEstimate ?? ctx.property.repairEstimate };
    const missing = missingForMove(ctx.deal, property, to);
    if (missing.length) {
      throw new ActionError(`Fill in: ${missing.map((f) => GATE_FIELD_LABELS[f]).join(", ")}.`);
    }

    const final = !isOpen(to);
    await updateDeal(ctx, {
      stage: to,
      stageEnteredAt: ctx.now,
      deadReason: to === "dead" ? deadReason : null,
      // Moving on leaves "No next step" unless a new one is given.
      nextStepText: null,
      nextStepDue: null,
      nextStepAssignedBy: null,
      ...(final ? { onHold: false, holdReason: null, holdResume: null, snoozeUntil: null, snoozeReason: null } : {}),
    });
    await addEvent(ctx, {
      dealId,
      type: "stage_change",
      fromStage: from,
      toStage: to,
      body: fieldLine.length ? fieldLine.join(", ") : null,
      reason: to === "dead" ? deadReason : move.reason,
    });
    if (!final && move.nextStepText && move.nextStepDue) {
      await writeNextStep(ctx, move.nextStepText, move.nextStepDue);
    }
    if (to === "dead") return toast("Marked dead", ctx);
    if (to === "closed") return toast("Closed", ctx);
    return toast(`Moved to ${STAGE_LABELS[to]}`, ctx);
  });
}

/** Dead deals only: a new deal for the same property in New Lead. The old one stays as is. */
export async function reopenAsNewLead(dealId: string): Promise<ActionResult> {
  let newId = "";
  const result = await withDeal(dealId, async (ctx) => {
    if (ctx.deal.stage !== "dead") throw new ActionError("Only dead deals can be reopened.");
    const ids = await ctx.tx.select({ id: deals.id }).from(deals).orderBy(asc(deals.id));
    newId = nextDealId(ids.map((r) => r.id));
    const due = addDaysET(todayET(ctx.now), 1);
    const text = "Call seller to introduce and qualify";
    await ctx.tx.insert(deals).values({
      id: newId,
      propertyId: ctx.deal.propertyId,
      agentId: ctx.deal.agentId,
      sellerName: ctx.deal.sellerName,
      sellerPhone: ctx.deal.sellerPhone,
      sellerEmail: ctx.deal.sellerEmail,
      leadSource: ctx.deal.leadSource,
      stage: "new_lead",
      stageEnteredAt: ctx.now,
      nextStepText: text,
      nextStepDue: due,
      nextStepAssignedBy: ctx.user.role === "manager" ? ctx.user.id : null,
      onHold: false,
      reopenedFromDealId: ctx.deal.id,
      agentAssignedAt: ctx.now,
      createdAt: ctx.now,
      createdBy: ctx.user.id,
    });
    await addEvent(ctx, { dealId: newId, type: "created", toStage: "new_lead", body: `Reopened from ${ctx.deal.id}` });
    await addEvent(ctx, { dealId: newId, type: "next_step_set", body: text, dueDate: due });
    return `Reopened as a new lead: ${ctx.property.address}`;
  });
  return result.ok ? { ...result, dealId: newId } : result;
}
