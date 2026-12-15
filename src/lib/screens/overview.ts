// Data for Team Overview (SPEC 9.8). Server only.
import "server-only";
import { and, asc, eq, inArray } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { dealEvents, type Agent } from "@/lib/db/schema";
import { eodNotesOn, flowEvents, getAllAgents, getFieldAgents, loadDealViews } from "@/lib/db/queries";
import type { DealView } from "@/lib/deal-view";
import { averageDaysInStage, conversion, visitsByDeal } from "@/lib/rules/flow";
import { eodState } from "@/lib/rules/report";
import { isOpen, OPEN_STAGES, type Stage } from "@/lib/rules/stages";
import { addDaysET, startOfDayET, todayET } from "@/lib/rules/time";

export type Range = "30" | "90" | "all";

export type StuckDeal = {
  view: DealView;
  why: string[];
  pastLimit: number;
  snoozedBy: string | null;
};

export type DoneRequest = { dealId: string; address: string; text: string; at: Date };

const sum = (views: DealView[]) => views.reduce((t, v) => t + v.value.amount, 0);

/** Stale or overdue deals, snoozed ones included, worst first. */
async function stuckDeals(open: DealView[], agents: Agent[]): Promise<StuckDeal[]> {
  const snoozeEvents = await db
    .select({ dealId: dealEvents.dealId, actorId: dealEvents.actorId })
    .from(dealEvents)
    .where(eq(dealEvents.type, "alert_snoozed"))
    .orderBy(asc(dealEvents.at));
  const lastSnoozer = new Map(snoozeEvents.map((e) => [e.dealId, e.actorId]));
  const nameOf = (id: string | undefined) => agents.find((a) => a.id === id)?.name ?? null;

  const stuck: StuckDeal[] = [];
  for (const view of open) {
    const all = [...view.status.alerts, ...view.status.snoozedAlerts];
    const why: string[] = [];
    if (all.includes("stale")) why.push(`Stale: no work for ${view.status.daysIdle} days (limit ${view.status.staleLimit})`);
    if (all.includes("overdue")) why.push(`Overdue: “${view.deal.nextStepText}”`);
    if (!why.length) continue;
    const snoozed = view.status.snoozedAlerts.some((a) => a === "stale" || a === "overdue");
    stuck.push({
      view,
      why,
      pastLimit: Math.max(view.status.daysPastLimit, view.status.daysOverdue),
      snoozedBy: snoozed ? nameOf(lastSnoozer.get(view.deal.id)) : null,
    });
  }
  return stuck.sort((a, b) => b.pastLimit - a.pastLimit || b.view.value.amount - a.view.value.amount);
}

/** Steps Priya assigned that were later marked done (last 7 days). */
async function doneRequests(views: DealView[], managerId: string, now: Date): Promise<DoneRequest[]> {
  const since = startOfDayET(addDaysET(todayET(now), -7));
  const events = await db
    .select()
    .from(dealEvents)
    .where(and(inArray(dealEvents.type, ["next_step_set", "next_step_done", "stage_change"]), inArray(dealEvents.dealId, views.map((v) => v.deal.id))))
    .orderBy(asc(dealEvents.at), asc(dealEvents.id));
  const setter = new Map<string, string | null>();
  const done: DoneRequest[] = [];
  for (const e of events) {
    if (e.type === "next_step_set") setter.set(e.dealId, e.actorId);
    if (e.type === "stage_change") setter.set(e.dealId, null); // a move clears the step
    if (e.type === "next_step_done") {
      if (setter.get(e.dealId) === managerId && e.at >= since) {
        const view = views.find((v) => v.deal.id === e.dealId)!;
        done.push({ dealId: e.dealId, address: view.property.address, text: e.body ?? "", at: e.at });
      }
      setter.set(e.dealId, null);
    }
  }
  return done.reverse();
}

export async function loadOverview(user: Agent, now: Date, range: Range) {
  const today = todayET(now);
  const [views, allAgents, fieldAgents, notesToday, flow] = await Promise.all([
    loadDealViews(user, now),
    getAllAgents(),
    getFieldAgents(),
    eodNotesOn(today),
    flowEvents(),
  ]);
  const open = views.filter((v) => isOpen(v.deal.stage));
  const totalValue = sum(open);

  const tiles = OPEN_STAGES.map((stage) => {
    const inStage = open.filter((v) => v.deal.stage === stage);
    return { stage, count: inStage.length, value: sum(inStage) };
  });

  const byAgent = fieldAgents.map((agent) => {
    const mine = open.filter((v) => v.deal.agentId === agent.id);
    const hasNote = notesToday.some((n) => n.agentId === agent.id);
    return {
      agent,
      openCount: mine.length,
      value: sum(mine),
      needing: mine.filter((v) => v.status.worst).length,
      note: eodState(hasNote, today, now),
    };
  });

  const rangeStart = range === "all" ? null : startOfDayET(addDaysET(today, -Number(range)));
  const visits = visitsByDeal(flow);
  const currentStage = new Map<string, Stage>(views.map((v) => [v.deal.id, v.deal.stage]));

  return {
    openCount: open.length,
    totalValue,
    needingCount: open.filter((v) => v.status.worst).length,
    tiles,
    stuck: await stuckDeals(open, allAgents),
    flags: views.filter((v) => v.deal.flagAt), // her current flags, acknowledged or not
    assignedSteps: open.filter((v) => v.deal.nextStepAssignedBy === user.id && v.deal.nextStepText),
    doneRequests: await doneRequests(views, user.id, now),
    closingThisWeek: open
      .filter((v) => v.status.closingThisWeek)
      .sort((a, b) => (a.status.daysToClose ?? 0) - (b.status.daysToClose ?? 0)),
    byAgent,
    conversion: conversion(visits, currentStage, rangeStart),
    stageTimes: averageDaysInStage(visits, rangeStart, now),
  };
}
