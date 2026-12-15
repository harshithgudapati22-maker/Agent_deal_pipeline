// Database tables (SPEC Section 7). Column names are snake_case.
import {
  boolean,
  date,
  integer,
  numeric,
  pgTable,
  serial,
  text,
  timestamp,
  unique,
} from "drizzle-orm/pg-core";

const ts = (name: string) => timestamp(name, { withTimezone: true, mode: "date" });
const day = (name: string) => date(name, { mode: "string" }); // 'YYYY-MM-DD', an Eastern calendar date

export const agents = pgTable("agents", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  role: text("role").$type<"agent" | "manager">().notNull(),
  label: text("label"),
});

export const properties = pgTable("properties", {
  id: text("id").primaryKey(),
  address: text("address").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  zip: text("zip").notNull(),
  propertyType: text("property_type").notNull(),
  beds: integer("beds"),
  baths: numeric("baths", { mode: "number" }),
  sqft: integer("sqft"),
  yearBuilt: integer("year_built"),
  lotSqft: integer("lot_sqft"),
  listPrice: integer("list_price"),
  arvEstimate: integer("arv_estimate"),
  repairEstimate: integer("repair_estimate"),
  rentEstimateMonthly: integer("rent_estimate_monthly"),
  createdAt: ts("created_at").notNull(),
});

export const deals = pgTable("deals", {
  id: text("id").primaryKey(),
  propertyId: text("property_id").notNull().references(() => properties.id),
  agentId: text("agent_id").notNull().references(() => agents.id),
  sellerName: text("seller_name").notNull(),
  sellerPhone: text("seller_phone"),
  sellerEmail: text("seller_email"),
  leadSource: text("lead_source"),
  stage: text("stage").$type<Stage>().notNull(),
  stageEnteredAt: ts("stage_entered_at").notNull(),
  offerPrice: integer("offer_price"),
  contractPrice: integer("contract_price"),
  expectedCloseDate: day("expected_close_date"),
  nextStepText: text("next_step_text"),
  nextStepDue: day("next_step_due"),
  nextStepAssignedBy: text("next_step_assigned_by"),
  onHold: boolean("on_hold").notNull().default(false),
  holdReason: text("hold_reason"),
  holdResume: day("hold_resume"),
  snoozeUntil: day("snooze_until"),
  snoozeReason: text("snooze_reason"),
  flagNote: text("flag_note"),
  flagAt: ts("flag_at"),
  flagAcknowledgedAt: ts("flag_acknowledged_at"),
  deadReason: text("dead_reason"),
  reopenedFromDealId: text("reopened_from_deal_id"),
  agentAssignedAt: ts("agent_assigned_at").notNull(),
  agentLastViewedAt: ts("agent_last_viewed_at"),
  createdAt: ts("created_at").notNull(),
  createdBy: text("created_by").notNull().references(() => agents.id),
});

// Append-only history. Never update or delete rows here.
export const dealEvents = pgTable("deal_events", {
  id: serial("id").primaryKey(),
  dealId: text("deal_id").notNull().references(() => deals.id),
  actorId: text("actor_id").notNull().references(() => agents.id),
  type: text("type").$type<EventType>().notNull(),
  at: ts("at").notNull(),
  fromStage: text("from_stage").$type<Stage>(),
  toStage: text("to_stage").$type<Stage>(),
  body: text("body"),
  reason: text("reason"),
  field: text("field"),
  oldValue: text("old_value"),
  newValue: text("new_value"),
  dueDate: day("due_date"),
});

export const eodNotes = pgTable(
  "eod_notes",
  {
    id: serial("id").primaryKey(),
    agentId: text("agent_id").notNull().references(() => agents.id),
    workDate: day("work_date").notNull(),
    body: text("body").notNull(),
    createdAt: ts("created_at").notNull(),
  },
  (t) => [unique("eod_notes_agent_day").on(t.agentId, t.workDate)],
);

export const appSettings = pgTable("app_settings", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
});

export type Stage =
  | "new_lead"
  | "evaluating"
  | "offer_sent"
  | "negotiating"
  | "under_contract"
  | "due_diligence"
  | "closing"
  | "closed"
  | "dead";

export type EventType =
  | "created"
  | "stage_change"
  | "note"
  | "next_step_set"
  | "next_step_done"
  | "next_step_rescheduled"
  | "estimate_edit"
  | "field_edit"
  | "hold_on"
  | "hold_off"
  | "alert_snoozed"
  | "alert_unsnoozed"
  | "priority_flag"
  | "flag_acknowledged"
  | "reassigned";

export type Agent = typeof agents.$inferSelect;
export type Property = typeof properties.$inferSelect;
export type Deal = typeof deals.$inferSelect;
export type DealEvent = typeof dealEvents.$inferSelect;
export type NewDealEvent = typeof dealEvents.$inferInsert;
export type EodNote = typeof eodNotes.$inferSelect;
