// Turns data/closer-seed.json + data/properties.json into database rows (SPEC Section 11).
// Pure: relative times are resolved against the `now` passed in.
import type { DealEvent, EventType, Stage } from "@/lib/db/schema";
import { moneyExact } from "@/lib/rules/format";
import { addDaysET, atTimeET, todayET, type DateET } from "@/lib/rules/time";

type RelAt = { day: number; time?: string; minutes_ago?: number };
type RelDay = { day: number };

export type SeedFile = {
  agents: { id: string; name: string; role: "agent" | "manager"; label?: string }[];
  deals: SeedDeal[];
  history: SeedEvent[];
  eod_notes: { agent: string; day: number; at: RelAt; body: string }[];
};

type SeedDeal = {
  id: string;
  property_id: string;
  agent: string;
  seller: { name: string; phone: string | null; email: string | null };
  lead_source: string | null;
  stage: Stage;
  offer_price: number | null;
  contract_price: number | null;
  expected_close: RelDay | null;
  next_step: { text: string; due: RelDay; assigned_by: string | null } | null;
  on_hold: { reason: string; resume: RelDay } | null;
  snooze: { until: RelDay; reason: string } | null;
  priority_flag: { note: string; flagged_at: RelAt; acknowledged: boolean } | null;
  dead_reason: string | null;
  property_overrides: Record<string, number>;
};

type SeedEvent = {
  deal_id: string;
  actor: string;
  type: EventType;
  at: RelAt;
  from?: Stage;
  to?: Stage;
  body?: string;
  reason?: string;
  due?: RelDay;
  resume?: RelDay;
  until?: RelDay;
  field?: string;
  old?: number | string;
  new?: number | string;
  fields?: Record<string, number>;
};

export type SeedProperty = {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  property_type: string;
  beds: number | null;
  baths: number | null;
  sqft: number | null;
  year_built: number | null;
  lot_sqft: number | null;
  list_price: number | null;
  arv_estimate: number | null;
  repair_estimate: number | null;
  rent_estimate_monthly: number | null;
};

/** A relative moment -> a real one. */
export function resolveAt(at: RelAt, now: Date): Date {
  if (at.minutes_ago !== undefined) return new Date(now.getTime() - at.minutes_ago * 60_000);
  const [h, m] = (at.time ?? "12:00").split(":").map(Number);
  return atTimeET(addDaysET(todayET(now), at.day), h, m);
}

/** A relative date -> an Eastern date. */
export function resolveDay(rel: RelDay | null | undefined, now: Date): DateET | null {
  return rel ? addDaysET(todayET(now), rel.day) : null;
}

const int = (n: number | null | undefined) => (n === null || n === undefined ? null : Math.round(n));

const FIELD_WORDS: Record<string, string> = { offer_price: "Offer", contract_price: "Contract" };

/** `fields` on a stage change -> a short line like "Offer $176,000". */
function fieldsLine(fields: Record<string, number> | undefined): string | null {
  if (!fields) return null;
  const parts = Object.entries(fields).map(([k, v]) => `${FIELD_WORDS[k] ?? k} ${moneyExact(v)}`);
  return parts.length ? parts.join(", ") : null;
}

type EventRow = Omit<DealEvent, "id">;

function buildEvent(e: SeedEvent, now: Date): EventRow {
  const due = e.due ?? e.resume ?? e.until;
  return {
    dealId: e.deal_id,
    actorId: e.actor,
    type: e.type,
    at: resolveAt(e.at, now),
    fromStage: e.from ?? null,
    toStage: e.to ?? null,
    body: e.body ?? fieldsLine(e.fields),
    reason: e.reason ?? null,
    field: e.field ?? null,
    oldValue: e.old === undefined ? null : String(e.old),
    newValue: e.new === undefined ? null : String(e.new),
    dueDate: resolveDay(due, now),
  };
}

function buildDeal(d: SeedDeal, events: EventRow[], now: Date) {
  const mine = events.filter((e) => e.dealId === d.id);
  const created = mine.find((e) => e.type === "created");
  if (!created) throw new Error(`Seed deal ${d.id} has no created event.`);
  const lastMove = mine.filter((e) => e.type === "stage_change").at(-1);
  const ack = mine.filter((e) => e.type === "flag_acknowledged").at(-1);
  const flag = d.priority_flag;
  return {
    id: d.id,
    propertyId: d.property_id,
    agentId: d.agent,
    sellerName: d.seller.name,
    sellerPhone: d.seller.phone,
    sellerEmail: d.seller.email,
    leadSource: d.lead_source,
    stage: d.stage,
    stageEnteredAt: (lastMove ?? created).at,
    offerPrice: int(d.offer_price),
    contractPrice: int(d.contract_price),
    expectedCloseDate: resolveDay(d.expected_close, now),
    nextStepText: d.next_step?.text ?? null,
    nextStepDue: resolveDay(d.next_step?.due, now),
    nextStepAssignedBy: d.next_step?.assigned_by ?? null,
    onHold: Boolean(d.on_hold),
    holdReason: d.on_hold?.reason ?? null,
    holdResume: resolveDay(d.on_hold?.resume, now),
    snoozeUntil: resolveDay(d.snooze?.until, now),
    snoozeReason: d.snooze?.reason ?? null,
    flagNote: flag?.note ?? null,
    flagAt: flag ? resolveAt(flag.flagged_at, now) : null,
    flagAcknowledgedAt: flag?.acknowledged && ack ? ack.at : null,
    deadReason: d.dead_reason,
    reopenedFromDealId: null,
    agentAssignedAt: created.at,
    agentLastViewedAt: null, // empty after a reset, so Priya's recent items show
    createdAt: created.at,
    createdBy: created.actorId,
  };
}

function buildProperty(p: SeedProperty, deal: SeedDeal | undefined, createdAt: Date) {
  const o = deal?.property_overrides ?? {};
  const pick = (key: keyof SeedProperty) => int((o[key] ?? p[key]) as number | null);
  return {
    id: p.id,
    address: p.address,
    city: p.city,
    state: p.state,
    zip: p.zip,
    propertyType: p.property_type,
    beds: pick("beds"),
    baths: p.baths,
    sqft: pick("sqft"),
    yearBuilt: pick("year_built"),
    lotSqft: pick("lot_sqft"),
    listPrice: pick("list_price"),
    arvEstimate: pick("arv_estimate"),
    repairEstimate: pick("repair_estimate"),
    rentEstimateMonthly: pick("rent_estimate_monthly"),
    createdAt,
  };
}

export type SeedRows = ReturnType<typeof buildSeed>;

/** Everything the database needs, with real dates. Events come back oldest first. */
export function buildSeed(seed: SeedFile, props: SeedProperty[], now: Date) {
  const events = seed.history
    .map((e) => buildEvent(e, now))
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const deals = seed.deals.map((d) => buildDeal(d, events, now));
  const properties = props.map((p) => {
    const seedDeal = seed.deals.find((d) => d.property_id === p.id);
    const deal = deals.find((d) => d.propertyId === p.id);
    return buildProperty(p, seedDeal, deal?.createdAt ?? now);
  });
  const agents = seed.agents.map((a) => ({ id: a.id, name: a.name, role: a.role, label: a.label ?? null }));
  const eodNotes = seed.eod_notes.map((n) => ({
    agentId: n.agent,
    workDate: addDaysET(todayET(now), n.day),
    body: n.body,
    createdAt: resolveAt(n.at, now),
  }));
  return { agents, properties, deals, events, eodNotes };
}
