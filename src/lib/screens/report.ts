// Data for the Day-End Report (SPEC 9.9). Server only.
import "server-only";
import { and, eq } from "drizzle-orm";
import { db } from "@/lib/db/client";
import { eodNotes, type Agent } from "@/lib/db/schema";
import { eventsForReport, getAllAgents, getFieldAgents, loadDealViews } from "@/lib/db/queries";
import { ALERT_ORDER, type AlertType } from "@/lib/rules/alerts";
import { describeEvent } from "@/lib/rules/describe";
import { formatClock } from "@/lib/rules/format";
import { buildDayReport, eodState, reportSentence, type ReportEvent } from "@/lib/rules/report";
import { isOpen } from "@/lib/rules/stages";
import { addDaysET, isAfterHours, startOfDayET, todayET } from "@/lib/rules/time";

export type ReportRow = {
  id: number;
  time: string;
  afterHours: boolean;
  actorName: string;
  actorIsManager: boolean;
  dealId: string;
  address: string;
  title: string;
  detail: string | null;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export async function loadReport(manager: Agent, now: Date, agentParam?: string, dateParam?: string) {
  const today = todayET(now);
  const fieldAgents = await getFieldAgents();
  const agent = fieldAgents.find((a) => a.id === agentParam) ?? fieldAgents.find((a) => a.id === "daniel") ?? fieldAgents[0];
  const date = dateParam && DATE_RE.test(dateParam) && dateParam <= today ? dateParam : today;

  const [views, allAgents, events, [note]] = await Promise.all([
    loadDealViews(manager, now), // the manager sees every deal
    getAllAgents(),
    eventsForReport(startOfDayET(date), startOfDayET(addDaysET(date, 1))),
    db.select().from(eodNotes).where(and(eq(eodNotes.agentId, agent.id), eq(eodNotes.workDate, date))),
  ]);

  const deals = views.map((v) => ({
    id: v.deal.id,
    agentId: v.deal.agentId,
    value: v.value.amount,
    nextStepText: v.deal.nextStepText,
    nextStepDue: v.deal.nextStepDue,
    stage: v.deal.stage,
  }));
  const report = buildDayReport(events, deals, agent.id, date, now);
  const nameOf = (id: string) => allAgents.find((a) => a.id === id)?.name ?? id;
  const managerIds = allAgents.filter((a) => a.role === "manager").map((a) => a.id);
  const addressOf = (dealId: string) => views.find((v) => v.deal.id === dealId)?.property.address ?? dealId;

  const toRow = (e: ReportEvent): ReportRow => {
    const text = describeEvent(e, nameOf);
    return {
      id: e.id,
      time: formatClock(e.at),
      afterHours: isAfterHours(e.at),
      actorName: nameOf(e.actorId),
      actorIsManager: managerIds.includes(e.actorId),
      dealId: e.dealId,
      address: addressOf(e.dealId),
      title: text.title,
      detail: text.detail,
    };
  };

  // Alert counts: the agent's open deals as they stand now (history doesn't keep past alert states).
  const mine = views.filter((v) => v.deal.agentId === agent.id && isOpen(v.deal.stage));
  const alertCounts = ALERT_ORDER.map((a): [AlertType, number] => [a, mine.filter((v) => v.status.alerts.includes(a)).length]);

  const flagRows = report.flags.map((e) => {
    const view = views.find((v) => v.deal.id === e.dealId);
    const acknowledged = Boolean(view?.deal.flagAcknowledgedAt && view.deal.flagAt && view.deal.flagAt.getTime() === e.at.getTime());
    const replaced = Boolean(view?.deal.flagAt && view.deal.flagAt.getTime() !== e.at.getTime());
    return { row: toRow(e), status: acknowledged ? "Acknowledged" : replaced ? "Replaced by a newer flag" : "Not acknowledged" };
  });

  return {
    agent,
    fieldAgents,
    date,
    today,
    report,
    sentence: reportSentence(agent.name, report),
    note: note ?? null,
    noteState: eodState(Boolean(note), date, now),
    rows: {
      stageMoves: report.stageMoves.map(toRow),
      closed: report.closed.map(toRow),
      died: report.died.map(toRow),
      updates: report.updates.map(toRow),
    },
    flagRows,
    stepsDue: report.stepsDue.map((d) => ({
      dealId: d.id,
      address: addressOf(d.id),
      text: d.nextStepText ?? "",
    })),
    alertCounts,
  };
}
