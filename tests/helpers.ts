import type { Deal, DealEvent } from "@/lib/db/schema";
import { atTimeET } from "@/lib/rules/time";

/** Fixed "now" for tests: Monday Dec 14 2026, 2:00 PM Eastern. */
export const NOW = atTimeET("2026-12-14", 14, 0);
export const TODAY = "2026-12-14";

/** A moment in Eastern time, e.g. et("2026-12-12", 10, 15). */
export const et = atTimeET;

export function makeDeal(overrides: Partial<Deal> = {}): Deal {
  return {
    id: "D99",
    propertyId: "P099",
    agentId: "daniel",
    sellerName: "Test Seller",
    sellerPhone: "555-0100",
    sellerEmail: null,
    leadSource: null,
    stage: "new_lead",
    stageEnteredAt: et("2026-12-01", 10),
    offerPrice: null,
    contractPrice: null,
    expectedCloseDate: null,
    nextStepText: "Call seller",
    nextStepDue: "2026-12-20",
    nextStepAssignedBy: null,
    onHold: false,
    holdReason: null,
    holdResume: null,
    snoozeUntil: null,
    snoozeReason: null,
    flagNote: null,
    flagAt: null,
    flagAcknowledgedAt: null,
    deadReason: null,
    reopenedFromDealId: null,
    agentAssignedAt: et("2026-12-01", 10),
    agentLastViewedAt: null,
    createdAt: et("2026-12-01", 10),
    createdBy: "daniel",
    ...overrides,
  };
}

let nextId = 1;
export function makeEvent(overrides: Partial<DealEvent> = {}): DealEvent {
  return {
    id: nextId++,
    dealId: "D99",
    actorId: "daniel",
    type: "note",
    at: NOW,
    fromStage: null,
    toStage: null,
    body: null,
    reason: null,
    field: null,
    oldValue: null,
    newValue: null,
    dueDate: null,
    ...overrides,
  };
}
