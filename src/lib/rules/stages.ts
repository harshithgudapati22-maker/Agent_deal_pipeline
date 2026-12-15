// Deal stages and allowed moves (SPEC Section 3). Pure.
import type { Stage } from "@/lib/db/schema";

export type { Stage };

/** The seven open stages, in order. */
export const OPEN_STAGES: Stage[] = [
  "new_lead",
  "evaluating",
  "offer_sent",
  "negotiating",
  "under_contract",
  "due_diligence",
  "closing",
];

export const ALL_STAGES: Stage[] = [...OPEN_STAGES, "closed", "dead"];

export const STAGE_LABELS: Record<Stage, string> = {
  new_lead: "New Lead",
  evaluating: "Evaluating",
  offer_sent: "Offer Sent",
  negotiating: "Negotiating",
  under_contract: "Under Contract",
  due_diligence: "Due Diligence",
  closing: "Closing",
  closed: "Closed",
  dead: "Dead",
};

/** The only two backward moves. Each needs a reason. */
const BACK_MOVES: [Stage, Stage][] = [
  ["negotiating", "evaluating"],
  ["due_diligence", "negotiating"],
];

export const DEAD_REASONS = [
  "No response",
  "Seller decided not to sell",
  "Price gap",
  "Seller took another offer",
  "Bad inspection",
  "Financing fell through",
  "Seller backed out",
  "Other",
] as const;

export function isOpen(stage: Stage): boolean {
  return OPEN_STAGES.includes(stage);
}

export function stageIndex(stage: Stage): number {
  return OPEN_STAGES.indexOf(stage);
}

export function isBackMove(from: Stage, to: Stage): boolean {
  return BACK_MOVES.some(([f, t]) => f === from && t === to);
}

export function isForwardMove(from: Stage, to: Stage): boolean {
  return isOpen(from) && isOpen(to) && stageIndex(to) === stageIndex(from) + 1;
}

/** SPEC 3.2: can a deal go from `from` to `to`? */
export function canMove(from: Stage, to: Stage): boolean {
  if (!isOpen(from)) return false; // Closed and Dead are final.
  if (to === "dead") return true;
  if (to === "closed") return from === "closing";
  return isForwardMove(from, to) || isBackMove(from, to);
}

/**
 * The moves the "Move stage" control offers for a stage: forward (or Closed) first,
 * so it's the one picked by default, then the move back, then Dead.
 */
export function allowedMoves(from: Stage): Stage[] {
  const moves = ALL_STAGES.filter((to) => to !== from && canMove(from, to));
  const rank = (to: Stage) => (to === "dead" ? 2 : isBackMove(from, to) ? 1 : 0);
  return moves.sort((a, b) => rank(a) - rank(b));
}

/** What a move needs besides the target stage. */
export function moveNeedsReason(from: Stage, to: Stage): boolean {
  return to === "dead" || isBackMove(from, to);
}

/**
 * Full move check without the gates: is the move allowed, and is the reason there
 * when one is needed? Returns an error message, or null when the move is fine.
 */
export function checkMove(from: Stage, to: Stage, reason?: string | null): string | null {
  if (!canMove(from, to)) {
    return `Can't move from ${STAGE_LABELS[from]} to ${STAGE_LABELS[to]}.`;
  }
  if (moveNeedsReason(from, to) && !reason?.trim()) {
    return to === "dead" ? "Pick a reason the deal died." : "Add a short reason for moving back.";
  }
  return null;
}

export type GateField =
  | "offer_price"
  | "arv_estimate"
  | "repair_estimate"
  | "contract_price"
  | "expected_close_date";

export const GATE_FIELD_LABELS: Record<GateField, string> = {
  offer_price: "Offer price",
  arv_estimate: "ARV estimate",
  repair_estimate: "Repair estimate",
  contract_price: "Contract price",
  expected_close_date: "Expected closing date",
};

/** Fields each gated stage requires (SPEC 3.3). */
export const GATES: Partial<Record<Stage, GateField[]>> = {
  offer_sent: ["offer_price", "arv_estimate", "repair_estimate"],
  under_contract: ["contract_price", "expected_close_date"],
};

export type GateValues = {
  offerPrice: number | null;
  contractPrice: number | null;
  expectedCloseDate: string | null;
  arvEstimate: number | null;
  repairEstimate: number | null;
};

const GATE_VALUE: Record<GateField, keyof GateValues> = {
  offer_price: "offerPrice",
  arv_estimate: "arvEstimate",
  repair_estimate: "repairEstimate",
  contract_price: "contractPrice",
  expected_close_date: "expectedCloseDate",
};

/** SPEC 3.3: the gate fields still empty for a move to `to`. */
export function missingForMove(
  deal: Pick<GateValues, "offerPrice" | "contractPrice" | "expectedCloseDate">,
  property: Pick<GateValues, "arvEstimate" | "repairEstimate">,
  to: Stage,
): GateField[] {
  const values: GateValues = { ...deal, ...property };
  const required = GATES[to] ?? [];
  return required.filter((field) => {
    const value = values[GATE_VALUE[field]];
    return value === null || value === undefined || value === "";
  });
}
