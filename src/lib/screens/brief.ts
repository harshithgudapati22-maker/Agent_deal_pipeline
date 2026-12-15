// Data for the Daily Brief (SPEC 9.3). Server only.
import "server-only";
import type { Agent } from "@/lib/db/schema";
import { eventsSince, getAllAgents, loadDealViews } from "@/lib/db/queries";
import { toLite, type DealLite, type DealView } from "@/lib/deal-view";
import { ALERT_ORDER, type AlertType } from "@/lib/rules/alerts";
import { describeEvent } from "@/lib/rules/describe";
import { sortMostUrgent } from "@/lib/rules/priority";
import { isOpen, OPEN_STAGES, type Stage } from "@/lib/rules/stages";
import { toDateET, todayET } from "@/lib/rules/time";

const TWO_DAYS_MS = 2 * 24 * 60 * 60 * 1000;

export type PriyaItem = {
  key: string;
  deal: DealLite;
  kind: "flag" | "other";
  quoted: boolean; // notes and flags are shown as quotes
  title: string;
  detail: string | null;
  at: Date;
};

export type PipelineBar = { stage: Stage; healthy: number; attention: number };

const sum = (views: DealView[]) => views.reduce((total, v) => total + v.value.amount, 0);

/** Priya's flags (until acknowledged) and her other changes since the agent last opened each deal. */
async function fromPriya(views: DealView[], now: Date): Promise<PriyaItem[]> {
  const agents = await getAllAgents();
  const managerIds = agents.filter((a) => a.role === "manager").map((a) => a.id);
  const nameOf = (id: string) => agents.find((a) => a.id === id)?.name ?? id;
  const twoDaysAgo = new Date(now.getTime() - TWO_DAYS_MS);
  // Fetch once from the earliest cutoff of any deal, then apply each deal's own cutoff.
  const cutoffOf = (v: DealView) => v.deal.agentLastViewedAt ?? twoDaysAgo;
  const earliest = Math.min(now.getTime(), ...views.map((v) => cutoffOf(v).getTime()));
  const events = await eventsSince(views.map((v) => v.deal.id), new Date(earliest));

  const items: PriyaItem[] = [];
  for (const view of views) {
    const { deal } = view;
    if (deal.flagAt && !deal.flagAcknowledgedAt) {
      items.push({ key: `flag-${deal.id}`, deal: toLite(view), kind: "flag", quoted: true, title: "Flagged as priority", detail: deal.flagNote, at: deal.flagAt });
    }
    const since = cutoffOf(view);
    for (const e of events) {
      if (e.dealId !== deal.id || !managerIds.includes(e.actorId) || e.type === "priority_flag") continue;
      if (e.at.getTime() <= since.getTime()) continue;
      const text = describeEvent(e, nameOf);
      items.push({ key: `e-${e.id}`, deal: toLite(view), kind: "other", quoted: e.type === "note", title: text.title, detail: text.detail, at: e.at });
    }
  }
  // Flags first, then newest first.
  return items.sort((a, b) => (a.kind === b.kind ? b.at.getTime() - a.at.getTime() : a.kind === "flag" ? -1 : 1));
}

export async function loadBrief(user: Agent, now: Date) {
  const views = await loadDealViews(user, now);
  const open = views.filter((v) => isOpen(v.deal.stage));
  const needing = open.filter((v) => v.status.worst);
  const month = todayET(now).slice(0, 7);

  const alertCounts = Object.fromEntries(
    ALERT_ORDER.map((a) => [a, open.filter((v) => v.status.alerts.includes(a)).length]),
  ) as Record<AlertType, number>;

  const underContract = open.filter((v) => v.deal.stage === "under_contract");
  const closedThisMonth = views.filter(
    (v) => v.deal.stage === "closed" && toDateET(v.deal.stageEnteredAt).slice(0, 7) === month,
  );

  const pipeline: PipelineBar[] = OPEN_STAGES.map((stage) => {
    const inStage = open.filter((v) => v.deal.stage === stage);
    const attention = inStage.filter((v) => v.status.worst).length;
    return { stage, healthy: inStage.length - attention, attention };
  });

  return {
    priya: await fromPriya(views, now),
    dueToday: open.filter((v) => v.status.dueToday).sort((a, b) => b.value.amount - a.value.amount),
    alertCounts,
    needingCount: needing.length,
    topUrgent: sortMostUrgent(needing.map((v) => ({ status: v.status, value: v.value.amount, view: v })))
      .slice(0, 3)
      .map((r) => r.view),
    closingThisWeek: open
      .filter((v) => v.status.closingThisWeek)
      .sort((a, b) => (a.status.daysToClose ?? 0) - (b.status.daysToClose ?? 0)),
    numbers: {
      openCount: open.length,
      pipelineValue: sum(open),
      underContractCount: underContract.length,
      underContractValue: sum(underContract),
      closedCount: closedThisMonth.length,
      closedValue: sum(closedThisMonth),
    },
    pipeline,
  };
}
