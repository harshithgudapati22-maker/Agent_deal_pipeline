// Zod schemas shared by the popups (React Hook Form) and the server actions.
// Form fields are strings; the schemas turn them into numbers, dates, or null.
import { z } from "zod";
import { ALL_STAGES, DEAD_REASONS } from "@/lib/rules/stages";

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const required = (label: string) => z.string().trim().min(1, `${label} is required.`);

export const dateField = (label: string) =>
  z.string().trim().regex(DATE_RE, `${label} is required.`);

/** "" or missing -> null, else a whole number of dollars (commas allowed). */
export const moneyField = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = Number(String(v).replace(/[$,\s]/g, ""));
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Enter a dollar amount." });
      return z.NEVER;
    }
    return Math.round(n);
  });

/** "" or missing -> null, else a number (decimals allowed, e.g. baths). */
const numberField = z
  .union([z.string(), z.number(), z.null(), z.undefined()])
  .transform((v, ctx) => {
    if (v === null || v === undefined || String(v).trim() === "") return null;
    const n = Number(String(v).replace(/,/g, ""));
    if (!Number.isFinite(n) || n < 0) {
      ctx.addIssue({ code: "custom", message: "Enter a number." });
      return z.NEVER;
    }
    return n;
  });

const optionalText = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v ? v : null));

export const noteSchema = z.object({
  body: z.string().trim().min(1, "Write a note.").max(2000, "Keep it under 2,000 characters."),
});

export const nextStepSchema = z.object({
  text: required("Next step").max(200),
  due: dateField("Due date"),
});

export const rescheduleSchema = z.object({
  due: dateField("New date"),
  reason: required("Reason").max(300),
});

export const holdSchema = z.object({
  reason: required("Reason").max(300),
  resume: dateField("Resume date"),
});

export const snoozeSchema = z.object({
  until: dateField("Snooze until"),
  reason: required("Reason").max(300),
});

export const flagSchema = z.object({ note: required("Note").max(500) });

export const reassignSchema = z.object({
  agentId: required("Agent"),
  reason: optionalText,
});

export const eodSchema = z.object({
  body: z.string().trim().min(1, "Write a short note.").max(2000),
  workDate: dateField("Date"),
});

export const moveSchema = z
  .object({
    to: z.enum(ALL_STAGES as [string, ...string[]]),
    reason: optionalText,
    deadReason: z.enum(DEAD_REASONS).optional(),
    deadOther: optionalText,
    offerPrice: moneyField,
    contractPrice: moneyField,
    arvEstimate: moneyField,
    repairEstimate: moneyField,
    expectedCloseDate: optionalText,
    nextStepText: optionalText,
    nextStepDue: optionalText,
  })
  .superRefine((v, ctx) => {
    if (v.to === "dead" && !v.deadReason) {
      ctx.addIssue({ code: "custom", path: ["deadReason"], message: "Pick a reason." });
    }
    if (v.to === "dead" && v.deadReason === "Other" && !v.deadOther) {
      ctx.addIssue({ code: "custom", path: ["deadOther"], message: "Say what happened." });
    }
    if (v.nextStepText && !v.nextStepDue) {
      ctx.addIssue({ code: "custom", path: ["nextStepDue"], message: "Pick a due date." });
    }
  });

export const EDITABLE_FIELDS = [
  "arv_estimate",
  "repair_estimate",
  "rent_estimate_monthly",
  "list_price",
  "offer_price",
  "contract_price",
  "expected_close_date",
  "seller_name",
  "seller_phone",
  "seller_email",
] as const;
export type EditableField = (typeof EDITABLE_FIELDS)[number];

export const editFieldSchema = z.object({
  field: z.enum(EDITABLE_FIELDS),
  value: z.string().trim().max(200),
});

const zip = z.string().trim().regex(/^\d{5}$/, "Zip must be 5 digits.");

export const newDealSchema = z
  .object({
    assignTo: optionalText,
    address: required("Address").max(200),
    city: required("City").max(100),
    state: z.string().trim().regex(/^[A-Z]{2}$/, "Pick a state."),
    zip,
    propertyType: required("Property type"),
    sellerName: required("Seller name").max(120),
    sellerPhone: optionalText,
    sellerEmail: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : null))
      .pipe(z.email("Enter a valid email.").nullable()),
    leadSource: optionalText,
    nextStepText: required("First next step").max(200),
    nextStepDue: dateField("Due date"),
    beds: numberField,
    baths: numberField,
    sqft: numberField,
    yearBuilt: numberField,
    lotSqft: numberField,
    listPrice: moneyField,
    arvEstimate: moneyField,
    repairEstimate: moneyField,
    rentEstimateMonthly: moneyField,
    confirmDuplicate: z.boolean().optional(),
  })
  .superRefine((v, ctx) => {
    if (!v.sellerPhone && !v.sellerEmail) {
      ctx.addIssue({ code: "custom", path: ["sellerPhone"], message: "Add a phone or an email." });
    }
  });

export type NewDealInput = z.input<typeof newDealSchema>;
export type MoveInput = z.input<typeof moveSchema>;

/** First Zod error message, for actions. */
export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Check the form.";
}
