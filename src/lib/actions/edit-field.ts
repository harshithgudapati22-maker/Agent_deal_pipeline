// Editing one estimate or deal field, with old and new values in history. Server only.
import "server-only";
import type { Deal, Property } from "@/lib/db/schema";
import { moneyField, type EditableField } from "@/lib/validation";
import { ActionError, addEvent, updateDeal, updateProperty, type DealContext } from "./run";

type Target =
  | { table: "property"; key: keyof Property; kind: "money"; estimate: boolean }
  | { table: "deal"; key: keyof Deal; kind: "money" | "date" | "text" };

const TARGETS: Record<EditableField, Target> = {
  arv_estimate: { table: "property", key: "arvEstimate", kind: "money", estimate: true },
  repair_estimate: { table: "property", key: "repairEstimate", kind: "money", estimate: true },
  rent_estimate_monthly: { table: "property", key: "rentEstimateMonthly", kind: "money", estimate: true },
  list_price: { table: "property", key: "listPrice", kind: "money", estimate: false },
  offer_price: { table: "deal", key: "offerPrice", kind: "money" },
  contract_price: { table: "deal", key: "contractPrice", kind: "money" },
  expected_close_date: { table: "deal", key: "expectedCloseDate", kind: "date" },
  seller_name: { table: "deal", key: "sellerName", kind: "text" },
  seller_phone: { table: "deal", key: "sellerPhone", kind: "text" },
  seller_email: { table: "deal", key: "sellerEmail", kind: "text" },
};

function toValue(kind: Target["kind"], raw: string): number | string | null {
  if (kind === "money") {
    const parsed = moneyField.safeParse(raw);
    if (!parsed.success) throw new ActionError("Enter a dollar amount.");
    return parsed.data;
  }
  if (raw === "") return null;
  if (kind === "date" && !/^\d{4}-\d{2}-\d{2}$/.test(raw)) throw new ActionError("Pick a date.");
  return raw;
}

function checkSellerContact(ctx: DealContext, field: EditableField, value: unknown) {
  if (field === "seller_name" && !value) throw new ActionError("The seller needs a name.");
  const phone = field === "seller_phone" ? value : ctx.deal.sellerPhone;
  const email = field === "seller_email" ? value : ctx.deal.sellerEmail;
  if (!phone && !email) throw new ActionError("Keep at least a phone or an email for the seller.");
  if (field === "seller_email" && value && !/^\S+@\S+\.\S+$/.test(String(value))) {
    throw new ActionError("Enter a valid email.");
  }
}

/** Apply one edit and write `estimate_edit` or `field_edit`. Returns false when nothing changed. */
export async function applyFieldEdit(ctx: DealContext, field: EditableField, raw: string): Promise<boolean> {
  const target = TARGETS[field];
  const value = toValue(target.kind, raw);
  if (field.startsWith("seller_")) checkSellerContact(ctx, field, value);

  const source = target.table === "property" ? ctx.property : ctx.deal;
  const old = (source as Record<string, unknown>)[target.key] as number | string | null;
  if (old === value) return false;

  if (target.table === "property") await updateProperty(ctx, { [target.key]: value });
  else await updateDeal(ctx, { [target.key]: value });

  const isEstimate = target.table === "property" && target.estimate;
  await addEvent(ctx, {
    dealId: ctx.deal.id,
    type: isEstimate ? "estimate_edit" : "field_edit",
    field,
    oldValue: old === null ? null : String(old),
    newValue: value === null ? null : String(value),
  });
  return true;
}
