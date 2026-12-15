"use server";
// createDeal (SPEC Section 8 and 9.7).
import { and, eq, inArray, sql } from "drizzle-orm";
import { canAccessDeal, userForAction } from "@/lib/auth";
import { db, type Tx } from "@/lib/db/client";
import { agents, dealEvents, deals, properties } from "@/lib/db/schema";
import { getNow } from "@/lib/now";
import { OPEN_STAGES } from "@/lib/rules/stages";
import { todayET } from "@/lib/rules/time";
import { newDealSchema } from "@/lib/validation";
import { nextDealId, nextPropertyId } from "./ids";
import { ActionError, failure, parse, revalidateAll, type ActionResult } from "./run";

const DUPLICATE_TEXT = "This address already has a deal. Open it instead?";

/** An open deal already exists at this address. Carries its id when the user may open it. */
class DuplicateError extends ActionError {
  constructor(public duplicateOf: string | null) {
    super(DUPLICATE_TEXT);
  }
}

/** An open deal at the same address and zip, if any. */
async function findDuplicate(q: Tx | typeof db, address: string, zip: string) {
  const [row] = await q
    .select({ id: deals.id, agentId: deals.agentId })
    .from(deals)
    .innerJoin(properties, eq(deals.propertyId, properties.id))
    .where(
      and(
        sql`lower(trim(${properties.address})) = lower(trim(${address}))`,
        eq(properties.zip, zip.trim()),
        inArray(deals.stage, OPEN_STAGES),
      ),
    );
  return row ?? null;
}

/** For the popup: warn as soon as the address and zip are filled in. */
export async function checkDuplicate(address: string, zip: string): Promise<{ dealId: string | null; found: boolean }> {
  const user = await userForAction();
  if (!address.trim() || !/^\d{5}$/.test(zip.trim())) return { dealId: null, found: false };
  const dup = await findDuplicate(db, address, zip);
  if (!dup) return { dealId: null, found: false };
  // Only link to a deal this user may open.
  return { dealId: canAccessDeal(user, dup) ? dup.id : null, found: true };
}

async function pickAgent(tx: Tx, userId: string, role: string, assignTo: string | null): Promise<string> {
  if (role === "agent") return userId; // agents always create for themselves
  if (!assignTo) throw new ActionError("Pick who this deal is assigned to.");
  const [agent] = await tx.select().from(agents).where(eq(agents.id, assignTo));
  if (!agent || agent.role !== "agent") throw new ActionError("Pick Daniel or Alex.");
  return agent.id;
}

export async function createDeal(input: unknown): Promise<ActionResult> {
  try {
    const user = await userForAction();
    const now = await getNow();
    const v = parse(newDealSchema, input);
    if (v.nextStepDue < todayET(now)) throw new ActionError("The due date can't be before today.");

    const dealId = await db.transaction(async (tx) => {
      const agentId = await pickAgent(tx, user.id, user.role, v.assignTo);
      const dup = await findDuplicate(tx, v.address, v.zip);
      if (dup && !v.confirmDuplicate) {
        throw new DuplicateError(canAccessDeal(user, dup) ? dup.id : null);
      }
      const propertyIds = (await tx.select({ id: properties.id }).from(properties)).map((r) => r.id);
      const dealIds = (await tx.select({ id: deals.id }).from(deals)).map((r) => r.id);
      const propertyId = nextPropertyId(propertyIds);
      const id = nextDealId(dealIds);

      await tx.insert(properties).values({
        id: propertyId,
        address: v.address,
        city: v.city,
        state: v.state,
        zip: v.zip,
        propertyType: v.propertyType,
        beds: v.beds === null ? null : Math.round(v.beds),
        baths: v.baths,
        sqft: v.sqft === null ? null : Math.round(v.sqft),
        yearBuilt: v.yearBuilt === null ? null : Math.round(v.yearBuilt),
        lotSqft: v.lotSqft === null ? null : Math.round(v.lotSqft),
        listPrice: v.listPrice,
        arvEstimate: v.arvEstimate,
        repairEstimate: v.repairEstimate,
        rentEstimateMonthly: v.rentEstimateMonthly,
        createdAt: now,
      });
      await tx.insert(deals).values({
        id,
        propertyId,
        agentId,
        sellerName: v.sellerName,
        sellerPhone: v.sellerPhone,
        sellerEmail: v.sellerEmail,
        leadSource: v.leadSource,
        stage: "new_lead",
        stageEnteredAt: now,
        nextStepText: v.nextStepText,
        nextStepDue: v.nextStepDue,
        nextStepAssignedBy: user.role === "manager" ? user.id : null,
        onHold: false,
        agentAssignedAt: now,
        createdAt: now,
        createdBy: user.id,
      });
      await tx.insert(dealEvents).values([
        { dealId: id, actorId: user.id, type: "created", at: now, toStage: "new_lead", body: "Deal created" },
        { dealId: id, actorId: user.id, type: "next_step_set", at: now, body: v.nextStepText, dueDate: v.nextStepDue },
      ]);
      return id;
    });
    revalidateAll();
    return { ok: true, message: "Deal created", dealId };
  } catch (error) {
    if (error instanceof DuplicateError) {
      return { ok: false, error: error.message, duplicateOf: error.duplicateOf };
    }
    return failure(error);
  }
}
