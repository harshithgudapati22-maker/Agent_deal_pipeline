// Per-request facts about an agent's day, shared by the shell, Brief, and Queue. Server only.
import "server-only";
import { cache } from "react";
import type { Agent } from "@/lib/db/schema";
import { eodNotesFor, loadDealViews } from "@/lib/db/queries";
import { missingEodDate } from "@/lib/rules/report";
import { todayET } from "@/lib/rules/time";

export type AgentDay = {
  noteDates: string[];
  hasNoteToday: boolean;
  missingNoteDate: string | null; // the end-of-day note the agent owes, if any
  needingCount: number; // open deals with a shown alert
  queueCount: number; // needing deals + the missing note
};

export const getAgentDay = cache(async (user: Agent, now: Date): Promise<AgentDay> => {
  if (user.role !== "agent") {
    return { noteDates: [], hasNoteToday: false, missingNoteDate: null, needingCount: 0, queueCount: 0 };
  }
  const [notes, views] = await Promise.all([eodNotesFor(user.id), loadDealViews(user, now)]);
  const noteDates = notes.map((n) => n.workDate);
  const missingNoteDate = missingEodDate(noteDates, now);
  const needingCount = views.filter((v) => v.status.worst).length;
  return {
    noteDates,
    hasNoteToday: noteDates.includes(todayET(now)),
    missingNoteDate,
    needingCount,
    queueCount: needingCount + (missingNoteDate ? 1 : 0),
  };
});
