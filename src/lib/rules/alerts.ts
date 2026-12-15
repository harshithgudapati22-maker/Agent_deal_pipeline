// Alerts and staleness (SPEC Section 6). Pure: takes the deal, its history and `now`.
import type { Deal, DealEvent, EventType, Stage } from "@/lib/db/schema";
import { isOpen } from "./stages";
import { daysBetween, toDateET, todayET } from "./time";

export type AlertType = "manager_flag" | "overdue" | "closing_passed" | "stale" | "no_next_step";

/** Worst first (SPEC 6.6). */
export const ALERT_ORDER: AlertType[] = [
  "manager_flag",
  "overdue",
  "closing_passed",
  "stale",
  "no_next_step",
];

export const ALERT_LABELS: Record<AlertType, string> = {
  manager_flag: "Manager flag",
  overdue: "Overdue",
  closing_passed: "Closing date passed",
  stale: "Stale",
  no_next_step: "No next step",
};

/** Calendar days without work before a deal is stale (more than this). */
export const STALE_LIMITS: Partial<Record<Stage, number>> = {
  new_lead: 2,
  evaluating: 5,
  offer_sent: 3,
  negotiating: 3,
  under_contract: 5,
  due_diligence: 7,
  closing: 3,
};

/** Alerts a snooze hides. Manager flag and Closing date passed always show. */
const SNOOZABLE: AlertType[] = ["overdue", "stale", "no_next_step"];

/**
 * Event types that are not "work" (SPEC 6.2). `alert_unsnoozed` is here too:
 * otherwise snoozing and then unsnoozing a deal would reset its stale clock.
 */
const NOT_WORK: EventType[] = ["alert_snoozed", "alert_unsnoozed", "hold_on", "hold_off", "flag_acknowledged"];

export type DealForAlerts = Pick<
  Deal,
  | "stage"
  | "agentId"
  | "agentAssignedAt"
  | "nextStepText"
  | "nextStepDue"
  | "expectedCloseDate"
  | "onHold"
  | "snoozeUntil"
  | "flagAt"
  | "flagAcknowledgedAt"
>;

export type EventForAlerts = Pick<DealEvent, "actorId" | "type" | "at">;

/**
 * The last time the deal's assigned agent worked on it. Counts from when the deal
 * was assigned to this agent (creation, or the last reassignment) if there's no work since.
 */
export function lastWorkAt(deal: DealForAlerts, events: EventForAlerts[]): Date {
  let latest = deal.agentAssignedAt;
  for (const event of events) {
    const isWork = event.actorId === deal.agentId && !NOT_WORK.includes(event.type);
    if (isWork && event.at.getTime() > latest.getTime()) latest = event.at;
  }
  return latest;
}

/** Calendar days in Eastern since the last work. */
export function daysIdle(deal: DealForAlerts, events: EventForAlerts[], now: Date): number {
  return daysBetween(toDateET(lastWorkAt(deal, events)), todayET(now));
}

export function isSnoozed(deal: Pick<Deal, "snoozeUntil">, now: Date): boolean {
  // Alerts come back on the snooze date itself.
  return deal.snoozeUntil !== null && todayET(now) < deal.snoozeUntil;
}

export type DealStatus = {
  alerts: AlertType[]; // shown, worst first
  snoozedAlerts: AlertType[]; // hidden by a snooze
  worst: AlertType | null;
  dueToday: boolean;
  closingThisWeek: boolean;
  daysIdle: number;
  staleLimit: number | null;
  daysPastLimit: number; // > 0 only when stale
  daysOverdue: number; // > 0 only when overdue
  daysToClose: number | null; // expected closing date minus today
};

/** Every alert that applies, before snoozing. */
function rawAlerts(deal: DealForAlerts, idle: number, today: string): AlertType[] {
  const found: AlertType[] = [];
  const limit = STALE_LIMITS[deal.stage];
  if (deal.flagAt && !deal.flagAcknowledgedAt) found.push("manager_flag");
  if (deal.nextStepDue && deal.nextStepDue < today) found.push("overdue");
  if (deal.expectedCloseDate && deal.expectedCloseDate < today) found.push("closing_passed");
  if (!deal.onHold && limit !== undefined && idle > limit) found.push("stale");
  if (!deal.nextStepText) found.push("no_next_step");
  return found;
}

/** SPEC 6.3: alerts, tags and day counts for one deal. Only open deals get alerts. */
export function getDealStatus(deal: DealForAlerts, events: EventForAlerts[], now: Date): DealStatus {
  const today = todayET(now);
  const open = isOpen(deal.stage);
  const idle = daysIdle(deal, events, now);
  const limit = STALE_LIMITS[deal.stage] ?? null;
  const all = open ? rawAlerts(deal, idle, today) : [];
  const snoozed = isSnoozed(deal, now);
  const alerts = all.filter((a) => !(snoozed && SNOOZABLE.includes(a)));
  const daysToClose = deal.expectedCloseDate ? daysBetween(today, deal.expectedCloseDate) : null;

  return {
    alerts,
    snoozedAlerts: all.filter((a) => !alerts.includes(a)),
    worst: alerts[0] ?? null,
    dueToday: open && deal.nextStepDue === today,
    closingThisWeek: open && daysToClose !== null && daysToClose >= 0 && daysToClose <= 7,
    daysIdle: idle,
    staleLimit: limit,
    daysPastLimit: all.includes("stale") && limit !== null ? idle - limit : 0,
    daysOverdue: all.includes("overdue") && deal.nextStepDue ? daysBetween(deal.nextStepDue, today) : 0,
    daysToClose,
  };
}

/** SPEC 6.3 by name: the alerts shown for a deal, worst first. */
export function getAlerts(deal: DealForAlerts, events: EventForAlerts[], now: Date): AlertType[] {
  return getDealStatus(deal, events, now).alerts;
}

/** The worst alert in a list (SPEC 6.6 order). */
export function worstAlert(alerts: AlertType[]): AlertType | null {
  return ALERT_ORDER.find((a) => alerts.includes(a)) ?? null;
}

export type CardColor = "white" | "red" | "slate" | "mustard";

/** Card or row color from the worst unsnoozed alert. */
export function cardColor(worst: AlertType | null): CardColor {
  if (worst === "manager_flag") return "mustard";
  if (worst === "overdue" || worst === "closing_passed") return "red";
  if (worst === "stale" || worst === "no_next_step") return "slate";
  return "white";
}
