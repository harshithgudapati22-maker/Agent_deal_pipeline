// Day-End Report (SPEC 9.9) and end-of-day note states (SPEC 5.3). Pure.
import type { DealEvent, Stage } from "@/lib/db/schema";
import { moneyExact, plural } from "./format";
import { isBackMove, isForwardMove } from "./stages";
import { addDaysET, isWorkday, startOfDayET, todayET, workdayEnd, type DateET } from "./time";

export type EodState = "written" | "due" | "missing" | "not_expected";

/** Written if there's a note; else "due" before 5 PM that day, "missing" after. */
export function eodState(hasNote: boolean, workDate: DateET, now: Date): EodState {
  if (hasNote) return "written";
  if (!isWorkday(workDate)) return "not_expected";
  return now.getTime() < workdayEnd(workDate).getTime() ? "due" : "missing";
}

/**
 * The work date whose note the agent is missing right now, if any:
 * today after 5 PM, else yesterday (when it was a workday). Today wins.
 */
export function missingEodDate(noteDates: DateET[], now: Date): DateET | null {
  const today = todayET(now);
  const yesterday = addDaysET(today, -1);
  if (eodState(noteDates.includes(today), today, now) === "missing") return today;
  if (eodState(noteDates.includes(yesterday), yesterday, now) === "missing") return yesterday;
  return null;
}

export type ReportEvent = Pick<
  DealEvent,
  | "id"
  | "dealId"
  | "actorId"
  | "type"
  | "at"
  | "fromStage"
  | "toStage"
  | "body"
  | "reason"
  | "field"
  | "oldValue"
  | "newValue"
  | "dueDate"
>;

/**
 * Which agents each event belongs to: the deal's agent at the time of the event.
 * A reassignment belongs to both the old and the new agent.
 * `events` are one deal's events, oldest first.
 */
export function ownersAtEvents(events: ReportEvent[], currentAgentId: string): Map<number, string[]> {
  const firstMove = events.find((e) => e.type === "reassigned");
  let owner = firstMove?.oldValue ?? currentAgentId;
  const owners = new Map<number, string[]>();
  for (const e of events) {
    if (e.type === "reassigned") {
      owners.set(e.id, [e.oldValue ?? owner, e.newValue ?? owner]);
      owner = e.newValue ?? owner;
    } else {
      owners.set(e.id, [owner]);
    }
  }
  return owners;
}

export type ReportDeal = {
  id: string;
  agentId: string;
  value: number;
  nextStepText: string | null;
  nextStepDue: DateET | null;
  stage: Stage;
};

const UPDATE_TYPES = [
  "note",
  "next_step_set",
  "next_step_done",
  "next_step_rescheduled",
  "estimate_edit",
  "field_edit",
  "hold_on",
  "hold_off",
  "alert_snoozed",
  "alert_unsnoozed",
  "reassigned",
  "created",
  "flag_acknowledged",
];

export type DayReport = {
  isToday: boolean;
  isFinal: boolean; // the day's 5 PM has passed
  events: ReportEvent[]; // the agent's events that day, oldest first
  stageMoves: ReportEvent[];
  closed: ReportEvent[];
  died: ReportEvent[];
  updates: ReportEvent[];
  flags: ReportEvent[];
  stepsDue: ReportDeal[]; // next steps due that day and not done
  counts: {
    newDeals: number;
    movedForward: number;
    movedBack: number;
    closed: number;
    closedValue: number;
    died: number;
    stepsDone: number;
    stepsNotDone: number;
  };
};

/** Events on `dateET` (Eastern midnight to midnight) that belong to `agentId`. */
export function eventsForAgentDay(
  allEvents: ReportEvent[],
  deals: ReportDeal[],
  agentId: string,
  dateET: DateET,
): ReportEvent[] {
  const start = startOfDayET(dateET).getTime();
  const end = startOfDayET(addDaysET(dateET, 1)).getTime();
  const result: ReportEvent[] = [];
  for (const deal of deals) {
    const dealEvents = allEvents
      .filter((e) => e.dealId === deal.id)
      .sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
    const owners = ownersAtEvents(dealEvents, deal.agentId);
    for (const e of dealEvents) {
      const t = e.at.getTime();
      if (t >= start && t < end && owners.get(e.id)?.includes(agentId)) result.push(e);
    }
  }
  return result.sort((a, b) => a.at.getTime() - b.at.getTime() || a.id - b.id);
}

export function buildDayReport(
  allEvents: ReportEvent[],
  deals: ReportDeal[],
  agentId: string,
  dateET: DateET,
  now: Date,
): DayReport {
  const events = eventsForAgentDay(allEvents, deals, agentId, dateET);
  const stageChanges = events.filter((e) => e.type === "stage_change");
  const closed = stageChanges.filter((e) => e.toStage === "closed");
  const died = stageChanges.filter((e) => e.toStage === "dead");
  const valueOf = (dealId: string) => deals.find((d) => d.id === dealId)?.value ?? 0;
  const stepsDue = deals.filter(
    (d) => d.agentId === agentId && d.nextStepText && d.nextStepDue === dateET,
  );

  return {
    isToday: dateET === todayET(now),
    isFinal: now.getTime() >= workdayEnd(dateET).getTime(),
    events,
    stageMoves: stageChanges.filter((e) => e.toStage !== "closed" && e.toStage !== "dead"),
    closed,
    died,
    updates: events.filter((e) => UPDATE_TYPES.includes(e.type)),
    flags: events.filter((e) => e.type === "priority_flag"),
    stepsDue,
    counts: {
      newDeals: events.filter((e) => e.type === "created").length,
      movedForward: stageChanges.filter((e) => e.fromStage && e.toStage && isForwardMove(e.fromStage, e.toStage)).length,
      movedBack: stageChanges.filter((e) => e.fromStage && e.toStage && isBackMove(e.fromStage, e.toStage)).length,
      closed: closed.length,
      closedValue: closed.reduce((sum, e) => sum + valueOf(e.dealId), 0),
      died: died.length,
      stepsDone: events.filter((e) => e.type === "next_step_done").length,
      stepsNotDone: stepsDue.length,
    },
  };
}

/** "Daniel moved 3 deals forward, closed 1 ($101,000), ... 5 steps are still due today." */
export function reportSentence(name: string, report: DayReport): string {
  const c = report.counts;
  const parts: string[] = [];
  if (c.movedForward) parts.push(`moved ${plural(c.movedForward, "deal")} forward`);
  if (c.movedBack) parts.push(`moved ${plural(c.movedBack, "deal")} back`);
  if (c.closed) parts.push(`closed ${c.closed} (${moneyExact(c.closedValue)})`);
  if (c.died) parts.push(`lost ${plural(c.died, "deal")}`);
  if (c.newDeals) parts.push(`added ${c.newDeals} new ${c.newDeals === 1 ? "deal" : "deals"}`);
  if (c.stepsDone) parts.push(`completed ${plural(c.stepsDone, "next step")}`);

  let sentence = parts.length ? `${name} ${listJoin(parts)}.` : quietDay(name, report.updates.length);
  const n = c.stepsNotDone;
  if (n && !report.isFinal) {
    sentence += ` ${n} ${n === 1 ? "step is" : "steps are"} still due${report.isToday ? " today" : ""}.`;
  } else if (n) {
    sentence += ` ${plural(n, "step")} due that day ${n === 1 ? "was" : "were"} missed.`;
  }
  return sentence;
}

/** Sentence for a day with no moves, closings, new deals or finished steps. */
function quietDay(name: string, updates: number): string {
  if (!updates) return `No deal activity for ${name}.`;
  return `${name} had ${plural(updates, "update")} and no stage moves.`;
}

function listJoin(parts: string[]): string {
  if (parts.length <= 1) return parts.join("");
  if (parts.length === 2) return parts.join(" and ");
  return parts.slice(0, -1).join(", ") + ", and " + parts[parts.length - 1];
}
