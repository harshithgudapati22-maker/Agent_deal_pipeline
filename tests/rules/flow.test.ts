import { describe, expect, it } from "vitest";
import type { Stage } from "@/lib/db/schema";
import { averageDaysInStage, conversion, visitsByDeal, type FlowEvent } from "@/lib/rules/flow";

const HOUR = 60 * 60 * 1000;
const t0 = new Date("2026-11-01T15:00:00Z").getTime();
const at = (hours: number) => new Date(t0 + hours * HOUR);

function ev(dealId: string, hours: number, toStage: Stage | null, type: FlowEvent["type"] = "stage_change"): FlowEvent {
  return { dealId, type, at: at(hours), toStage };
}

// X: offer_sent -> negotiating -> evaluating -> offer_sent -> negotiating (back and forth)
// Y: offer_sent -> dead
// Z: still in offer_sent
const events: FlowEvent[] = [
  ev("X", 0, null, "created"),
  ev("X", 24, "evaluating"),
  ev("X", 48, "offer_sent"),
  ev("X", 72, "negotiating"),
  ev("X", 96, "evaluating"),
  ev("X", 120, "offer_sent"),
  ev("X", 144, "negotiating"),
  ev("Y", 0, null, "created"),
  ev("Y", 24, "evaluating"),
  ev("Y", 48, "offer_sent"),
  ev("Y", 60, "dead"),
  ev("Z", 0, null, "created"),
  ev("Z", 24, "evaluating"),
  ev("Z", 48, "offer_sent"),
];
const current = new Map<string, Stage>([
  ["X", "negotiating"],
  ["Y", "dead"],
  ["Z", "offer_sent"],
]);

describe("conversion", () => {
  const steps = conversion(visitsByDeal(events), current, null);
  const offerToNeg = steps.find((s) => s.from === "offer_sent" && s.to === "negotiating")!;

  it("counts a deal once even if it went back and forth", () => {
    expect(offerToNeg.entered).toBe(3);
    expect(offerToNeg.converted).toBe(1);
  });

  it("counts Dead as not converted and lists still-in-stage separately", () => {
    expect(offerToNeg.stillIn).toBe(1);
    const newToEval = steps.find((s) => s.from === "new_lead")!;
    expect(newToEval).toMatchObject({ entered: 3, converted: 3, stillIn: 0 });
  });

  it("respects the time range", () => {
    const late = conversion(visitsByDeal(events), current, at(100));
    expect(late.find((s) => s.from === "offer_sent")!.entered).toBe(1);
  });
});

describe("averageDaysInStage", () => {
  it("adds up repeat visits and rounds days down", () => {
    // X spends 36h + 30h = 66h (2.75 days) in evaluating over two visits.
    const visits = visitsByDeal([
      ev("X", 0, null, "created"),
      ev("X", 10, "evaluating"),
      ev("X", 46, "offer_sent"),
      ev("X", 50, "negotiating"),
      ev("X", 60, "evaluating"),
      ev("X", 90, "offer_sent"),
    ]);
    const evaluating = averageDaysInStage(visits, null, at(200)).find((s) => s.stage === "evaluating")!;
    expect(evaluating.deals).toBe(1);
    expect(evaluating.avgDays).toBe(2);
  });

  it("marks a bottleneck when the average is over the stale limit", () => {
    const visits = visitsByDeal([ev("X", 0, null, "created")]);
    const newLead = averageDaysInStage(visits, null, at(24 * 4)).find((s) => s.stage === "new_lead")!;
    expect(newLead.avgDays).toBe(4);
    expect(newLead.bottleneck).toBe(true);
  });
});
