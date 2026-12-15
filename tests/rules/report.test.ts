import { describe, expect, it } from "vitest";
import { buildDayReport, eodState, missingEodDate, reportSentence, type ReportDeal } from "@/lib/rules/report";
import { atTimeET } from "@/lib/rules/time";
import { makeEvent } from "../helpers";

const day = "2026-12-14";
const deals: ReportDeal[] = [
  { id: "A", agentId: "daniel", value: 101000, nextStepText: null, nextStepDue: null, stage: "closed" },
  { id: "B", agentId: "daniel", value: 150000, nextStepText: "Call", nextStepDue: day, stage: "negotiating" },
  { id: "C", agentId: "alex", value: 90000, nextStepText: "Call", nextStepDue: day, stage: "evaluating" },
];

describe("buildDayReport", () => {
  const events = [
    // 11:30 PM Eastern on Dec 13 is the previous day, even though it is Dec 14 in UTC.
    makeEvent({ dealId: "B", type: "note", at: atTimeET("2026-12-13", 23, 30) }),
    makeEvent({ dealId: "A", type: "stage_change", fromStage: "closing", toStage: "closed", at: atTimeET(day, 10) }),
    makeEvent({ dealId: "B", type: "stage_change", fromStage: "offer_sent", toStage: "negotiating", at: atTimeET(day, 11) }),
    makeEvent({ dealId: "B", type: "stage_change", fromStage: "negotiating", toStage: "evaluating", at: atTimeET(day, 12) }),
    makeEvent({ dealId: "B", type: "next_step_done", at: atTimeET(day, 13) }),
    // Alex's deal does not show on Daniel's report.
    makeEvent({ dealId: "C", type: "note", at: atTimeET(day, 10) }),
    // Next day.
    makeEvent({ dealId: "B", type: "note", at: atTimeET("2026-12-15", 0, 5) }),
  ];

  it("puts events into the right Eastern day and counts moves", () => {
    const report = buildDayReport(events, deals, "daniel", day, atTimeET(day, 14));
    expect(report.events).toHaveLength(4);
    expect(report.counts).toMatchObject({
      movedForward: 1,
      movedBack: 1,
      closed: 1,
      closedValue: 101000,
      died: 0,
      stepsDone: 1,
      stepsNotDone: 1,
    });
  });

  it("counts deaths", () => {
    const died = [makeEvent({ dealId: "B", type: "stage_change", fromStage: "evaluating", toStage: "dead", at: atTimeET(day, 9) })];
    expect(buildDayReport(died, deals, "daniel", day, atTimeET(day, 14)).counts.died).toBe(1);
  });

  it("says steps are still due before 5 PM and missed after", () => {
    const before = buildDayReport(events, deals, "daniel", day, atTimeET(day, 14));
    expect(reportSentence("Daniel", before)).toContain("1 step is still due today.");
    const after = buildDayReport(events, deals, "daniel", day, atTimeET(day, 18));
    expect(reportSentence("Daniel", after)).toContain("was missed");
  });

  it("follows the deal's agent at the time of each event", () => {
    const moved = [
      makeEvent({ dealId: "C", type: "note", actorId: "daniel", at: atTimeET(day, 9) }),
      makeEvent({ dealId: "C", type: "reassigned", actorId: "priya", oldValue: "daniel", newValue: "alex", at: atTimeET(day, 10) }),
      makeEvent({ dealId: "C", type: "note", actorId: "alex", at: atTimeET(day, 11) }),
    ];
    const daniel = buildDayReport(moved, deals, "daniel", day, atTimeET(day, 14));
    const alex = buildDayReport(moved, deals, "alex", day, atTimeET(day, 14));
    expect(daniel.events.map((e) => e.type)).toEqual(["note", "reassigned"]);
    expect(alex.events.map((e) => e.type)).toEqual(["reassigned", "note"]);
  });

  it("says when a day had only updates", () => {
    const notes = [makeEvent({ dealId: "C", type: "note", at: atTimeET(day, 9) })];
    const alex = buildDayReport(notes, deals, "alex", day, atTimeET(day, 18));
    expect(reportSentence("Alex", alex)).toBe("Alex had 1 update and no stage moves. 1 step due that day was missed.");
    const empty = buildDayReport([], deals, "daniel", "2026-12-12", atTimeET(day, 18));
    expect(reportSentence("Daniel", empty)).toBe("No deal activity for Daniel.");
  });
});

describe("end-of-day note state", () => {
  it("is due before 5 PM, missing after, written with a note", () => {
    expect(eodState(false, day, atTimeET(day, 16, 59))).toBe("due");
    expect(eodState(false, day, atTimeET(day, 17, 0))).toBe("missing");
    expect(eodState(true, day, atTimeET(day, 18, 0))).toBe("written");
  });

  it("is not expected on weekends", () => {
    expect(eodState(false, "2026-12-12", atTimeET(day, 10))).toBe("not_expected");
  });

  it("finds the missing note: today after 5 PM, else yesterday", () => {
    expect(missingEodDate([], atTimeET(day, 18))).toBe(day);
    expect(missingEodDate([day], atTimeET("2026-12-15", 9))).toBeNull();
    expect(missingEodDate([], atTimeET("2026-12-15", 9))).toBe(day);
    // Monday morning: yesterday was Sunday, so nothing is missing.
    expect(missingEodDate([], atTimeET(day, 9))).toBeNull();
  });
});
