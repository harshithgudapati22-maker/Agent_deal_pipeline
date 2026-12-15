"use client";
import { useMemo } from "react";
// Move stage popup (SPEC 3.2, 3.3). Offers only the allowed moves and asks for whatever
// the gate needs (prefilled), a reason for back moves, a dead reason, and an optional next step.
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { moveStage } from "@/lib/actions/stage";
import type { DealLite } from "@/lib/deal-view";
import { allowedMoves, DEAD_REASONS, GATES, isBackMove, isOpen, STAGE_LABELS, type GateField, type Stage } from "@/lib/rules/stages";
import { addDaysET } from "@/lib/rules/time";
import { cn } from "@/lib/utils";
import { moveSchema, type MoveInput } from "@/lib/validation";
import { ActionDialog, Field, inputClass, NativeSelect, useActionForm } from "./form-bits";

const GATE_INPUT: Record<GateField, { key: keyof MoveInput; label: string; type: "money" | "date" }> = {
  offer_price: { key: "offerPrice", label: "Offer price", type: "money" },
  arv_estimate: { key: "arvEstimate", label: "ARV (est.)", type: "money" },
  repair_estimate: { key: "repairEstimate", label: "Repair cost (est.)", type: "money" },
  contract_price: { key: "contractPrice", label: "Contract price", type: "money" },
  expected_close_date: { key: "expectedCloseDate", label: "Expected closing date", type: "date" },
};

/** Client-side gate and reason checks on the form values. The server checks again with the saved deal. */
function moveFormSchema(from: Stage) {
  return moveSchema.superRefine((v, ctx) => {
    for (const field of GATES[v.to as Stage] ?? []) {
      const key = GATE_INPUT[field].key as keyof typeof v;
      if (v[key] === null || v[key] === undefined) {
        ctx.addIssue({ code: "custom", path: [key], message: `${GATE_INPUT[field].label} is needed for this stage.` });
      }
    }
    if (isBackMove(from, v.to as Stage) && !v.reason) {
      ctx.addIssue({ code: "custom", path: ["reason"], message: "Add a short reason for moving back." });
    }
  });
}

function moveLabel(from: Stage, to: Stage): string {
  if (to === "dead") return "Mark as dead";
  if (to === "closed") return "Mark closed ✓";
  if (isBackMove(from, to)) return `← Back to ${STAGE_LABELS[to]}`;
  return `→ ${STAGE_LABELS[to]}`;
}

/** The main button names the move, so it's clear before clicking: "Move to Negotiating". */
function submitLabel(from: Stage, to: Stage): string {
  if (to === "dead") return "Mark dead";
  if (to === "closed") return "Mark closed";
  if (isBackMove(from, to)) return `Move back to ${STAGE_LABELS[to]}`;
  return `Move to ${STAGE_LABELS[to]}`;
}

const asText = (n: number | null) => (n === null ? "" : String(n));

export function MoveDialog({ deal, today, onClose, initialTo }: { deal: DealLite; today: string; onClose: () => void; initialTo?: Stage }) {
  const schema = useMemo(() => moveFormSchema(deal.stage), [deal.stage]);
  const moves = allowedMoves(deal.stage);
  const firstTo = initialTo ?? moves[0];
  const { form, onSubmit, pending } = useActionForm<MoveInput>(
    schema as never,
    {
      to: firstTo,
      reason: "",
      deadOther: "",
      offerPrice: asText(deal.offerPrice),
      contractPrice: asText(deal.contractPrice ?? null),
      arvEstimate: asText(deal.arvEstimate),
      repairEstimate: asText(deal.repairEstimate),
      expectedCloseDate: deal.expectedCloseDate ?? "",
      nextStepText: "",
      nextStepDue: addDaysET(today, 1),
    },
    (v) => moveStage(deal.id, v),
    onClose,
  );
  const to = form.watch("to") as Stage;
  const e = form.formState.errors;
  const gate = GATES[to] ?? [];
  const final = !isOpen(to);

  return (
    <ActionDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={to === "dead" ? "Mark as dead" : to === "closed" ? "Mark closed" : "Move stage"}
      description={`${deal.address}, ${deal.city} · now ${STAGE_LABELS[deal.stage]}`}
      formId="move-form"
      onSubmit={onSubmit}
      pending={pending}
      error={e.root?.message}
      submitLabel={submitLabel(deal.stage, to)}
      wide
    >
      {!initialTo && (
        <fieldset className="space-y-2">
          <legend className="mb-1.5 text-sm font-semibold">Move to</legend>
          {moves.map((m) => (
            <label
              key={m}
              className={cn(
                "flex min-h-11 cursor-pointer items-center gap-3 rounded-lg border px-3 py-2",
                to === m ? "border-mustard bg-mustard-tint" : "border-line bg-white",
              )}
            >
              <input type="radio" value={m} className="accent-[#c9a227]" {...form.register("to")} />
              {moveLabel(deal.stage, m)}
            </label>
          ))}
        </fieldset>
      )}

      {gate.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {gate.map((field) => {
            const input = GATE_INPUT[field];
            const error = e[input.key]?.message as string | undefined;
            return (
              <Field key={field} label={input.label} htmlFor={`move-${field}`} error={error}>
                <Input
                  id={`move-${field}`}
                  type={input.type === "date" ? "date" : "text"}
                  inputMode={input.type === "money" ? "numeric" : undefined}
                  placeholder={input.type === "money" ? "$" : undefined}
                  className={inputClass}
                  {...form.register(input.key)}
                />
              </Field>
            );
          })}
        </div>
      )}

      {isBackMove(deal.stage, to) && (
        <Field label="Reason for moving back" htmlFor="move-reason" error={e.reason?.message}>
          <Input id="move-reason" className={inputClass} maxLength={300} placeholder="Inspection found issues" {...form.register("reason")} />
        </Field>
      )}

      {to === "dead" && (
        <>
          <Field label="Why did it die?" htmlFor="move-dead" error={e.deadReason?.message}>
            <NativeSelect id="move-dead" defaultValue="" {...form.register("deadReason")}>
              <option value="" disabled>
                Pick a reason
              </option>
              {DEAD_REASONS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </NativeSelect>
          </Field>
          {form.watch("deadReason") === "Other" && (
            <Field label="What happened?" htmlFor="move-other" error={e.deadOther?.message}>
              <Textarea id="move-other" rows={2} maxLength={300} {...form.register("deadOther")} />
            </Field>
          )}
        </>
      )}

      {!final && (
        <div className="space-y-3 rounded-lg border border-line bg-page p-3">
          <p className="text-sm text-ink-2">
            Optional: what you&apos;ll do next on this deal in its new stage, and when. If you leave it empty, the deal
            shows a “No next step” alert until you set one.
          </p>
          <Field label="Next step" htmlFor="move-step" error={e.nextStepText?.message}>
            <Input id="move-step" className={inputClass} maxLength={200} {...form.register("nextStepText")} />
          </Field>
          <Field label="Due" htmlFor="move-step-due" error={e.nextStepDue?.message}>
            <Input id="move-step-due" type="date" min={today} className={inputClass} {...form.register("nextStepDue")} />
          </Field>
        </div>
      )}
    </ActionDialog>
  );
}
