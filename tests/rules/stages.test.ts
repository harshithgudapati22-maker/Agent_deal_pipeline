import { describe, expect, it } from "vitest";
import { allowedMoves, canMove, checkMove, missingForMove, OPEN_STAGES } from "@/lib/rules/stages";

describe("canMove", () => {
  it("allows forward one step", () => {
    expect(canMove("new_lead", "evaluating")).toBe(true);
    expect(canMove("due_diligence", "closing")).toBe(true);
  });

  it("refuses skipping a stage", () => {
    expect(canMove("new_lead", "offer_sent")).toBe(false);
    expect(canMove("evaluating", "under_contract")).toBe(false);
  });

  it("allows only the two back moves", () => {
    expect(canMove("negotiating", "evaluating")).toBe(true);
    expect(canMove("due_diligence", "negotiating")).toBe(true);
    expect(canMove("offer_sent", "evaluating")).toBe(false);
    expect(canMove("closing", "due_diligence")).toBe(false);
    expect(canMove("under_contract", "negotiating")).toBe(false);
  });

  it("allows Dead from every open stage", () => {
    for (const stage of OPEN_STAGES) expect(canMove(stage, "dead")).toBe(true);
  });

  it("allows Closed only from Closing", () => {
    expect(canMove("closing", "closed")).toBe(true);
    for (const stage of OPEN_STAGES.filter((s) => s !== "closing")) {
      expect(canMove(stage, "closed")).toBe(false);
    }
  });

  it("moves nothing out of Closed or Dead", () => {
    expect(allowedMoves("closed")).toEqual([]);
    expect(allowedMoves("dead")).toEqual([]);
    expect(canMove("dead", "new_lead")).toBe(false);
    expect(canMove("closed", "closing")).toBe(false);
  });

  it("offers only allowed moves, forward first, then back, then dead", () => {
    expect(allowedMoves("negotiating")).toEqual(["under_contract", "evaluating", "dead"]);
    expect(allowedMoves("due_diligence")).toEqual(["closing", "negotiating", "dead"]);
    expect(allowedMoves("closing")).toEqual(["closed", "dead"]);
    expect(allowedMoves("new_lead")).toEqual(["evaluating", "dead"]);
  });
});

describe("checkMove", () => {
  it("refuses Dead without a reason", () => {
    expect(checkMove("offer_sent", "dead", "")).not.toBeNull();
    expect(checkMove("offer_sent", "dead", "Price gap")).toBeNull();
  });

  it("needs a reason for a back move", () => {
    expect(checkMove("negotiating", "evaluating", null)).not.toBeNull();
    expect(checkMove("negotiating", "evaluating", "New info")).toBeNull();
  });

  it("needs no reason for a forward move", () => {
    expect(checkMove("new_lead", "evaluating")).toBeNull();
  });
});

describe("missingForMove", () => {
  const emptyDeal = { offerPrice: null, contractPrice: null, expectedCloseDate: null };
  const emptyProperty = { arvEstimate: null, repairEstimate: null };

  it("lists exactly the missing fields for Offer Sent", () => {
    expect(missingForMove(emptyDeal, emptyProperty, "offer_sent")).toEqual([
      "offer_price",
      "arv_estimate",
      "repair_estimate",
    ]);
    expect(
      missingForMove({ ...emptyDeal, offerPrice: 150000 }, { arvEstimate: 250000, repairEstimate: null }, "offer_sent"),
    ).toEqual(["repair_estimate"]);
  });

  it("lists exactly the missing fields for Under Contract", () => {
    expect(missingForMove(emptyDeal, emptyProperty, "under_contract")).toEqual([
      "contract_price",
      "expected_close_date",
    ]);
    expect(
      missingForMove({ ...emptyDeal, contractPrice: 170000 }, emptyProperty, "under_contract"),
    ).toEqual(["expected_close_date"]);
  });

  it("has no gate for other stages", () => {
    expect(missingForMove(emptyDeal, emptyProperty, "evaluating")).toEqual([]);
  });
});
