// Plain-words text for a history event. Used by the Deal page and the Day-End Report. Pure.
import type { DealEvent } from "@/lib/db/schema";
import { formatDate, moneyExact } from "./format";
import { STAGE_LABELS } from "./stages";

export type EventForText = Pick<
  DealEvent,
  "type" | "actorId" | "fromStage" | "toStage" | "body" | "reason" | "field" | "oldValue" | "newValue" | "dueDate"
>;

export type EventText = { title: string; detail: string | null };

export const FIELD_LABELS: Record<string, string> = {
  arv_estimate: "ARV (est.)",
  repair_estimate: "Repair cost (est.)",
  rent_estimate_monthly: "Rent per month (est.)",
  list_price: "Asking price",
  offer_price: "Offer price",
  contract_price: "Contract price",
  expected_close_date: "Expected closing",
  seller_name: "Seller name",
  seller_phone: "Seller phone",
  seller_email: "Seller email",
  agent_id: "Agent",
};

const MONEY_FIELDS = [
  "arv_estimate",
  "repair_estimate",
  "rent_estimate_monthly",
  "list_price",
  "offer_price",
  "contract_price",
];

/** Show a stored field value the way people read it. */
export function fieldValueText(field: string | null, value: string | null): string {
  if (value === null || value === "") return "empty";
  if (field && MONEY_FIELDS.includes(field) && /^\d+$/.test(value)) return moneyExact(Number(value));
  if (field === "expected_close_date" && /^\d{4}-\d{2}-\d{2}$/.test(value)) return formatDate(value);
  return value;
}

function join(...parts: (string | null | undefined)[]): string | null {
  const kept = parts.filter((p): p is string => Boolean(p && p.trim()));
  return kept.length ? kept.join(" · ") : null;
}

function stageText(e: EventForText): EventText {
  const from = e.fromStage ? STAGE_LABELS[e.fromStage] : "";
  if (e.toStage === "dead") return { title: `Marked dead (was ${from})`, detail: join(e.reason, e.body) };
  if (e.toStage === "closed") return { title: "Closed", detail: e.body };
  const to = e.toStage ? STAGE_LABELS[e.toStage] : "";
  return { title: `Moved ${from} → ${to}`, detail: join(e.body, e.reason && `Reason: ${e.reason}`) };
}

/** What happened, in plain words. `name` turns an agent id into a name. */
export function describeEvent(e: EventForText, name: (id: string) => string): EventText {
  const due = e.dueDate ? formatDate(e.dueDate) : "";
  switch (e.type) {
    case "created":
      return { title: "Deal created", detail: null };
    case "stage_change":
      return stageText(e);
    case "note":
      return { title: "Note", detail: e.body };
    case "next_step_set":
      return { title: `Next step set: ${e.body ?? ""}`, detail: due ? `Due ${due}` : null };
    case "next_step_done":
      return { title: `Next step done: ${e.body ?? ""}`, detail: null };
    case "next_step_rescheduled":
      return { title: `Next step moved to ${due}: ${e.body ?? ""}`, detail: e.reason && `Reason: ${e.reason}` };
    case "estimate_edit":
    case "field_edit":
      return {
        title: `${FIELD_LABELS[e.field ?? ""] ?? e.field} changed`,
        detail: `${fieldValueText(e.field, e.oldValue)} → ${fieldValueText(e.field, e.newValue)}`,
      };
    case "hold_on":
      return { title: `Put on hold until ${due}`, detail: e.body };
    case "hold_off":
      return { title: "Taken off hold", detail: null };
    case "alert_snoozed":
      return { title: `Alerts snoozed until ${due}`, detail: e.body };
    case "alert_unsnoozed":
      return { title: "Alerts unsnoozed", detail: null };
    case "priority_flag":
      return { title: "Flagged as priority", detail: e.body };
    case "flag_acknowledged":
      return { title: "Flag acknowledged", detail: null };
    case "reassigned":
      return {
        title: `Reassigned from ${name(e.oldValue ?? "")} to ${name(e.newValue ?? "")} by ${name(e.actorId)}`,
        detail: e.body,
      };
  }
}
