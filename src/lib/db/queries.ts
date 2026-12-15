// Read queries. Every query that returns deals takes the current user and
// filters by role on the server (SPEC Section 2).
import "server-only";
import { and, asc, desc, eq, gte, inArray, lt, or } from "drizzle-orm";
import { notFound } from "next/navigation";
import { cache } from "react";
import { canAccessDeal } from "@/lib/auth";
import type { DealView } from "@/lib/deal-view";
import { getDealStatus } from "@/lib/rules/alerts";
import { dealValue } from "@/lib/rules/priority";
import { daysBetween, toDateET, todayET } from "@/lib/rules/time";
import { db } from "./client";
import { agents, dealEvents, deals, eodNotes, properties, type Agent } from "./schema";

export async function getAllAgents(): Promise<Agent[]> {
  return db.select().from(agents).orderBy(asc(agents.id));
}

export async function getFieldAgents(): Promise<Agent[]> {
  return db.select().from(agents).where(eq(agents.role, "agent")).orderBy(asc(agents.name));
}

/** Rows for deals this user may see. An agent only gets their own. */
async function visibleDealRows(user: Agent, dealId?: string) {
  const filters = [];
  if (user.role === "agent") filters.push(eq(deals.agentId, user.id));
  if (dealId) filters.push(eq(deals.id, dealId));
  return db
    .select({ deal: deals, property: properties, agentName: agents.name })
    .from(deals)
    .innerJoin(properties, eq(deals.propertyId, properties.id))
    .innerJoin(agents, eq(deals.agentId, agents.id))
    .where(filters.length ? and(...filters) : undefined);
}

/** The few event fields the staleness rule needs, for these deals. */
async function workEvents(dealIds: string[]) {
  if (!dealIds.length) return [];
  return db
    .select({ dealId: dealEvents.dealId, actorId: dealEvents.actorId, type: dealEvents.type, at: dealEvents.at })
    .from(dealEvents)
    .where(inArray(dealEvents.dealId, dealIds));
}

/** Every deal the user may see, with alerts and value worked out for `now`. */
export const loadDealViews = cache(async (user: Agent, now: Date): Promise<DealView[]> => {
  const rows = await visibleDealRows(user);
  const events = await workEvents(rows.map((r) => r.deal.id));
  const byDeal = new Map<string, typeof events>();
  for (const e of events) byDeal.set(e.dealId, [...(byDeal.get(e.dealId) ?? []), e]);
  const today = todayET(now);

  return rows.map(({ deal, property, agentName }) => ({
    deal,
    property,
    agentName,
    status: getDealStatus(deal, byDeal.get(deal.id) ?? [], now),
    value: dealValue(deal, property),
    daysInStage: Math.max(0, daysBetween(toDateET(deal.stageEnteredAt), today)),
  }));
});

/** One deal the user may see, or a 404. */
export async function loadDealView(user: Agent, dealId: string, now: Date): Promise<DealView> {
  const [row] = await visibleDealRows(user, dealId);
  if (!row || !canAccessDeal(user, row.deal)) notFound();
  const events = await workEvents([dealId]);
  return {
    ...row,
    status: getDealStatus(row.deal, events, now),
    value: dealValue(row.deal, row.property),
    daysInStage: Math.max(0, daysBetween(toDateET(row.deal.stageEnteredAt), todayET(now))),
  };
}

/** Full history for one deal, newest first. Call only after the deal passed the access check. */
export async function loadDealHistory(dealId: string) {
  return db
    .select()
    .from(dealEvents)
    .where(eq(dealEvents.dealId, dealId))
    .orderBy(desc(dealEvents.at), desc(dealEvents.id));
}

/** Events by anyone on these deals since a moment, newest first. */
export async function eventsSince(dealIds: string[], since: Date) {
  if (!dealIds.length) return [];
  return db
    .select()
    .from(dealEvents)
    .where(and(inArray(dealEvents.dealId, dealIds), gte(dealEvents.at, since)))
    .orderBy(desc(dealEvents.at));
}

/** Events in [from, to), plus every reassignment (needed to know who owned a deal when). */
export async function eventsForReport(from: Date, to: Date) {
  return db
    .select()
    .from(dealEvents)
    .where(
      or(
        and(gte(dealEvents.at, from), lt(dealEvents.at, to)),
        eq(dealEvents.type, "reassigned"),
      ),
    );
}

/** Every event's stage-flow fields, for conversion and time in stage. */
export async function flowEvents() {
  return db
    .select({ dealId: dealEvents.dealId, type: dealEvents.type, at: dealEvents.at, toStage: dealEvents.toStage })
    .from(dealEvents)
    .where(inArray(dealEvents.type, ["created", "stage_change"]));
}

export async function eodNotesFor(agentId: string) {
  return db.select().from(eodNotes).where(eq(eodNotes.agentId, agentId)).orderBy(desc(eodNotes.workDate));
}

export async function eodNotesOn(workDate: string) {
  return db.select().from(eodNotes).where(eq(eodNotes.workDate, workDate));
}

/** Lead sources already used, for the New Deal suggestions. */
export async function leadSources(): Promise<string[]> {
  const rows = await db.selectDistinct({ source: deals.leadSource }).from(deals);
  return rows.map((r) => r.source).filter((s): s is string => Boolean(s)).sort();
}
