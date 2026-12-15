// Data for the Action Queue (SPEC 9.4). Each deal appears once, in its worst alert's group.
import "server-only";
import type { Agent } from "@/lib/db/schema";
import { loadDealViews } from "@/lib/db/queries";
import type { DealView } from "@/lib/deal-view";
import { ALERT_ORDER, isSnoozed, type AlertType } from "@/lib/rules/alerts";
import { formatDate, formatShortDate, plural } from "@/lib/rules/format";
import { isOpen, STAGE_LABELS } from "@/lib/rules/stages";

export type QueueGroup = { alert: AlertType; views: DealView[] };

/** How many days the problem has gone on, for sorting inside a group. */
function daysForSort(view: DealView, alert: AlertType): number {
  const s = view.status;
  if (alert === "overdue") return s.daysOverdue;
  if (alert === "closing_passed") return -(s.daysToClose ?? 0);
  return s.daysIdle;
}

/** The reason in plain words. */
export function alertReason(view: DealView, alert: AlertType): string {
  const { deal, status } = view;
  switch (alert) {
    case "manager_flag":
      return `Priya: “${deal.flagNote ?? ""}”`;
    case "overdue":
      return `“${deal.nextStepText}” was due ${formatShortDate(deal.nextStepDue!)}. ${plural(status.daysOverdue, "day")} overdue.`;
    case "closing_passed":
      return `Closing date was ${formatDate(deal.expectedCloseDate!)}. Not closed yet.`;
    case "stale":
      return `No work for ${plural(status.daysIdle, "day")}. Limit for ${STAGE_LABELS[deal.stage]} is ${status.staleLimit}.`;
    case "no_next_step":
      return "No next step. Set one so this deal keeps moving.";
  }
}

export async function loadQueue(user: Agent, now: Date, filter: AlertType | null) {
  const views = await loadDealViews(user, now);
  const open = views.filter((v) => isOpen(v.deal.stage));
  const needing = open.filter((v) => v.status.worst);

  const counts = Object.fromEntries(
    ALERT_ORDER.map((a) => [a, needing.filter((v) => v.status.alerts.includes(a)).length]),
  ) as Record<AlertType, number>;

  const shown = filter ? needing.filter((v) => v.status.alerts.includes(filter)) : needing;
  const groups: QueueGroup[] = ALERT_ORDER.map((alert) => ({
    alert,
    views: shown
      .filter((v) => v.status.worst === alert)
      .sort((a, b) => daysForSort(b, alert) - daysForSort(a, alert) || b.value.amount - a.value.amount),
  })).filter((g) => g.views.length > 0);

  return {
    needingCount: needing.length,
    counts,
    groups,
    snoozed: open.filter((v) => isSnoozed(v.deal, now)),
  };
}
