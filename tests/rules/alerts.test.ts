import { describe, expect, it } from "vitest";
import { cardColor, daysIdle, getAlerts, getDealStatus, worstAlert } from "@/lib/rules/alerts";
import { et, makeDeal, makeEvent, NOW } from "../helpers";

const created = et("2026-12-01", 10);
const base = { createdAt: created, agentAssignedAt: created };

describe("staleness", () => {
  it("New Lead idle 2 days is not stale, 3 days is", () => {
    const deal = makeDeal({ ...base, stage: "new_lead" });
    const twoDays = [makeEvent({ at: et("2026-12-12", 10) })];
    const threeDays = [makeEvent({ at: et("2026-12-11", 10) })];
    expect(getAlerts(deal, twoDays, NOW)).not.toContain("stale");
    expect(getAlerts(deal, threeDays, NOW)).toContain("stale");
  });

  it("counts calendar days in Eastern, not 24-hour periods", () => {
    const deal = makeDeal(base);
    const lastWork = [makeEvent({ at: et("2026-12-13", 23, 59) })];
    expect(daysIdle(deal, lastWork, et("2026-12-14", 0, 1))).toBe(1);
  });

  it("does not reset the stale clock for Priya's note", () => {
    const deal = makeDeal({ ...base, stage: "new_lead" });
    const events = [
      makeEvent({ at: et("2026-12-10", 10) }),
      makeEvent({ actorId: "priya", at: et("2026-12-13", 10) }),
    ];
    expect(getAlerts(deal, events, NOW)).toContain("stale");
  });

  it("does not count snoozing, unsnoozing, holding or acknowledging as work", () => {
    const deal = makeDeal({ ...base, stage: "new_lead" });
    const events = [
      makeEvent({ at: et("2026-12-10", 10) }),
      makeEvent({ type: "alert_snoozed", at: et("2026-12-13", 10) }),
      makeEvent({ type: "alert_unsnoozed", at: et("2026-12-13", 10, 30) }),
      makeEvent({ type: "hold_on", at: et("2026-12-13", 11) }),
      makeEvent({ type: "hold_off", at: et("2026-12-13", 12) }),
      makeEvent({ type: "flag_acknowledged", at: et("2026-12-14", 9) }),
    ];
    expect(daysIdle(deal, events, NOW)).toBe(4);
    expect(getAlerts(deal, events, NOW)).toContain("stale");
  });

  it("is never stale while on hold, even after 12 days", () => {
    const deal = makeDeal({ ...base, onHold: true, holdResume: "2026-12-20" });
    const events = [makeEvent({ at: et("2026-12-02", 10) })];
    expect(daysIdle(deal, events, NOW)).toBe(12);
    expect(getAlerts(deal, events, NOW)).not.toContain("stale");
  });

  it("counts from creation for a deal Priya created that Daniel never touched", () => {
    const at = et("2026-12-11", 10);
    const deal = makeDeal({ createdAt: at, agentAssignedAt: at, createdBy: "priya" });
    const events = [makeEvent({ actorId: "priya", type: "created", at })];
    expect(getAlerts(deal, events, NOW)).toContain("stale");
  });

  it("counts from the reassignment when the new agent has not worked yet", () => {
    const deal = makeDeal({ ...base, agentId: "alex", agentAssignedAt: et("2026-12-13", 10) });
    const events = [makeEvent({ actorId: "daniel", at: et("2026-12-02", 10) })];
    expect(daysIdle(deal, events, NOW)).toBe(1);
  });
});

describe("snooze", () => {
  const overdueStaleDeal = makeDeal({
    ...base,
    stage: "closing",
    nextStepDue: "2026-12-10",
    expectedCloseDate: "2026-12-12",
    flagAt: et("2026-12-13", 9),
  });
  const oldWork = [makeEvent({ at: et("2026-12-02", 10) })];

  it("hides Overdue, Stale and No next step, but not the flag or Closing date passed", () => {
    const snoozed = { ...overdueStaleDeal, snoozeUntil: "2026-12-16" };
    expect(getAlerts(overdueStaleDeal, oldWork, NOW)).toEqual(["manager_flag", "overdue", "closing_passed", "stale"]);
    expect(getAlerts(snoozed, oldWork, NOW)).toEqual(["manager_flag", "closing_passed"]);
    const noStep = makeDeal({ ...base, nextStepText: null, nextStepDue: null, snoozeUntil: "2026-12-16" });
    expect(getAlerts(noStep, [], NOW)).not.toContain("no_next_step");
  });

  it("brings alerts back on the snooze date itself", () => {
    const snoozed = { ...overdueStaleDeal, snoozeUntil: "2026-12-14" };
    expect(getAlerts(snoozed, oldWork, NOW)).toContain("overdue");
    expect(getAlerts(snoozed, oldWork, NOW)).toContain("stale");
  });
});

describe("due dates and closing dates", () => {
  const recent = [makeEvent({ at: et("2026-12-14", 9) })];

  it("next step due yesterday is Overdue", () => {
    const deal = makeDeal({ ...base, nextStepDue: "2026-12-13" });
    expect(getAlerts(deal, recent, NOW)).toContain("overdue");
  });

  it("next step due today is a Due today tag, not Overdue", () => {
    const deal = makeDeal({ ...base, nextStepDue: "2026-12-14" });
    const status = getDealStatus(deal, recent, NOW);
    expect(status.alerts).not.toContain("overdue");
    expect(status.dueToday).toBe(true);
  });

  it("closing date yesterday and not closed is Closing date passed", () => {
    const deal = makeDeal({ ...base, stage: "closing", expectedCloseDate: "2026-12-13" });
    expect(getAlerts(deal, recent, NOW)).toContain("closing_passed");
  });

  it("gives a closed deal no alerts", () => {
    const deal = makeDeal({
      ...base,
      stage: "closed",
      expectedCloseDate: "2026-12-01",
      nextStepText: null,
      nextStepDue: null,
    });
    expect(getAlerts(deal, [], NOW)).toEqual([]);
  });

  it("flags an open deal with no next step", () => {
    const deal = makeDeal({ ...base, nextStepText: null, nextStepDue: null });
    expect(getAlerts(deal, recent, NOW)).toEqual(["no_next_step"]);
  });

  it("tags closing within 7 days", () => {
    const deal = makeDeal({ ...base, stage: "closing", expectedCloseDate: "2026-12-19" });
    expect(getDealStatus(deal, recent, NOW).closingThisWeek).toBe(true);
    const later = makeDeal({ ...base, stage: "closing", expectedCloseDate: "2026-12-22" });
    expect(getDealStatus(later, recent, NOW).closingThisWeek).toBe(false);
  });
});

describe("worstAlert and card color", () => {
  it("orders flag, overdue, closing passed, stale, no next step", () => {
    expect(worstAlert(["no_next_step", "stale"])).toBe("stale");
    expect(worstAlert(["stale", "closing_passed"])).toBe("closing_passed");
    expect(worstAlert(["closing_passed", "overdue"])).toBe("overdue");
    expect(worstAlert(["overdue", "manager_flag"])).toBe("manager_flag");
    expect(worstAlert([])).toBeNull();
  });

  it("picks the card color from the worst alert", () => {
    expect(cardColor("manager_flag")).toBe("mustard");
    expect(cardColor("overdue")).toBe("red");
    expect(cardColor("closing_passed")).toBe("red");
    expect(cardColor("stale")).toBe("slate");
    expect(cardColor("no_next_step")).toBe("slate");
    expect(cardColor(null)).toBe("white");
  });
});
