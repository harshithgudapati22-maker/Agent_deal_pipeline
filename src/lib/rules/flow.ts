// Deal flow for Team Overview (SPEC 9.8 item 6): conversion and average days in stage. Pure.
import type { DealEvent, Stage } from "@/lib/db/schema";
import { STALE_LIMITS } from "./alerts";
import { OPEN_STAGES } from "./stages";

const DAY_MS = 24 * 60 * 60 * 1000;

export type FlowEvent = Pick<DealEvent, "dealId" | "type" | "at" | "toStage">;

export type Visit = { stage: Stage; start: Date; end: Date | null };

/** The stages one deal has been in, oldest first. `events` are that deal's events. */
export function stageVisits(events: FlowEvent[]): Visit[] {
  const sorted = [...events].sort((a, b) => a.at.getTime() - b.at.getTime());
  const visits: Visit[] = [];
  for (const e of sorted) {
    const enters = e.type === "created" ? "new_lead" : e.type === "stage_change" ? e.toStage : null;
    if (!enters) continue;
    const current = visits[visits.length - 1];
    if (current) current.end = e.at;
    visits.push({ stage: enters, start: e.at, end: null });
  }
  return visits;
}

/** Group events by deal and turn each into visits. */
export function visitsByDeal(events: FlowEvent[]): Map<string, Visit[]> {
  const grouped = new Map<string, FlowEvent[]>();
  for (const e of events) grouped.set(e.dealId, [...(grouped.get(e.dealId) ?? []), e]);
  const result = new Map<string, Visit[]>();
  for (const [dealId, list] of grouped) result.set(dealId, stageVisits(list));
  return result;
}

export type ConversionStep = {
  from: Stage;
  to: Stage;
  entered: number; // deals that entered `from` in the range
  converted: number; // of those, deals that ever reached `to`
  stillIn: number; // of those, deals sitting in `from` right now
};

/** The forward steps, including Closing → Closed. */
export const FLOW_STEPS: [Stage, Stage][] = [
  ...OPEN_STAGES.slice(0, -1).map((s, i): [Stage, Stage] => [s, OPEN_STAGES[i + 1]]),
  ["closing", "closed"],
];

/**
 * Conversion per step. A deal counts once per step even if it went back and forth.
 * Dead deals simply never reach `to`, so they count as not converted.
 * `rangeStart` null means all time.
 */
export function conversion(
  visits: Map<string, Visit[]>,
  currentStage: Map<string, Stage>,
  rangeStart: Date | null,
): ConversionStep[] {
  return FLOW_STEPS.map(([from, to]) => {
    let entered = 0;
    let converted = 0;
    let stillIn = 0;
    for (const [dealId, list] of visits) {
      const inRange = list.some(
        (v) => v.stage === from && (!rangeStart || v.start.getTime() >= rangeStart.getTime()),
      );
      if (!inRange) continue;
      entered += 1;
      if (list.some((v) => v.stage === to)) converted += 1;
      if (currentStage.get(dealId) === from) stillIn += 1;
    }
    return { from, to, entered, converted, stillIn };
  });
}

export type StageTime = {
  stage: Stage;
  deals: number;
  avgDays: number; // rounded down
  limit: number | null;
  bottleneck: boolean; // average over the stale limit
};

/**
 * Average days in each open stage. Repeat visits to a stage are added together per deal;
 * the open visit runs until `now`. Days are rounded down.
 */
export function averageDaysInStage(
  visits: Map<string, Visit[]>,
  rangeStart: Date | null,
  now: Date,
): StageTime[] {
  return OPEN_STAGES.map((stage) => {
    const totals: number[] = [];
    for (const list of visits.values()) {
      const mine = list.filter(
        (v) => v.stage === stage && (!rangeStart || v.start.getTime() >= rangeStart.getTime()),
      );
      if (!mine.length) continue;
      totals.push(mine.reduce((sum, v) => sum + ((v.end ?? now).getTime() - v.start.getTime()), 0));
    }
    const avgMs = totals.length ? totals.reduce((a, b) => a + b, 0) / totals.length : 0;
    const avgDays = Math.floor(avgMs / DAY_MS);
    const limit = STALE_LIMITS[stage] ?? null;
    return { stage, deals: totals.length, avgDays, limit, bottleneck: limit !== null && avgDays > limit };
  });
}
