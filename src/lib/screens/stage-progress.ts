// Stage progress for the Deal page (SPEC 9.6): finished stages with the date entered and
// the days spent there (repeat visits added up), the current stage, and future stages. Pure.
import type { Stage } from "@/lib/db/schema";
import { stageVisits, type FlowEvent } from "@/lib/rules/flow";
import { OPEN_STAGES, isOpen, stageIndex } from "@/lib/rules/stages";
import { daysBetween, toDateET, type DateET } from "@/lib/rules/time";

export type ProgressStep = {
  stage: Stage;
  state: "done" | "current" | "future" | "skipped";
  enteredOn: DateET | null; // first time the deal entered the stage
  days: number; // calendar days spent there, all visits
};

export function stageProgress(events: FlowEvent[], current: Stage, now: Date): ProgressStep[] {
  const visits = stageVisits(events);
  // For a dead deal, "how far it got" is the last open stage it was in.
  const lastOpen = isOpen(current) ? current : [...visits].reverse().find((v) => isOpen(v.stage))?.stage ?? "new_lead";
  const reachedIndex = current === "closed" ? OPEN_STAGES.length : stageIndex(lastOpen);

  return OPEN_STAGES.map((stage, i) => {
    const mine = visits.filter((v) => v.stage === stage);
    const days = mine.reduce((sum, v) => sum + daysBetween(toDateET(v.start), toDateET(v.end ?? now)), 0);
    const enteredOn = mine[0] ? toDateET(mine[0].start) : null;
    let state: ProgressStep["state"] = "future";
    if (stage === current) state = "current";
    else if (i < reachedIndex || (current === "dead" && stage === lastOpen)) state = mine.length ? "done" : "skipped";
    return { stage, state, enteredOn, days };
  });
}
