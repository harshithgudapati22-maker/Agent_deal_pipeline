// Shared plumbing for deal actions (SPEC Section 8):
// user + permission, one transaction for the change and its history, then revalidate.
import "server-only";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { canAccessDeal, PermissionError, userForAction } from "@/lib/auth";
import { db, type Tx } from "@/lib/db/client";
import { dealEvents, deals, properties, type Agent, type Deal, type NewDealEvent, type Property } from "@/lib/db/schema";
import { getNow } from "@/lib/now";
import { firstError } from "@/lib/validation";
import type { z } from "zod";

export type ActionResult =
  | { ok: true; message: string; dealId?: string }
  | { ok: false; error: string; duplicateOf?: string | null };

/** A rule or permission problem to show the user. */
export class ActionError extends Error {}

export type DealContext = { tx: Tx; user: Agent; now: Date; deal: Deal; property: Property };

/** Turn known errors into a result; let real bugs throw. */
export function failure(error: unknown): ActionResult {
  if (error instanceof ActionError || error instanceof PermissionError) {
    return { ok: false, error: error.message };
  }
  throw error;
}

export function revalidateAll() {
  revalidatePath("/", "layout");
}

/**
 * Load the deal (locked for update), check the user may touch it, run `work` in the
 * same transaction, and revalidate. `work` returns the toast text.
 */
export async function withDeal(
  dealId: string,
  work: (ctx: DealContext) => Promise<string>,
  options: { role?: "agent" | "manager" } = {},
): Promise<ActionResult> {
  try {
    const user = await userForAction();
    if (options.role && user.role !== options.role) {
      throw new ActionError(options.role === "manager" ? "Only the manager can do that." : "Only the agent can do that.");
    }
    const now = await getNow();
    const message = await db.transaction(async (tx) => {
      const [row] = await tx
        .select({ deal: deals, property: properties })
        .from(deals)
        .innerJoin(properties, eq(deals.propertyId, properties.id))
        .where(eq(deals.id, dealId))
        .for("update");
      if (!row || !canAccessDeal(user, row.deal)) throw new ActionError("Deal not found.");
      return work({ tx, user, now, deal: row.deal, property: row.property });
    });
    revalidateAll();
    return { ok: true, message, dealId };
  } catch (error) {
    return failure(error);
  }
}

/** Append one history row. History is never updated or deleted. */
export async function addEvent(
  ctx: Pick<DealContext, "tx" | "user" | "now">,
  event: Omit<NewDealEvent, "actorId" | "at" | "id">,
) {
  await ctx.tx.insert(dealEvents).values({ ...event, actorId: ctx.user.id, at: ctx.now });
}

export async function updateDeal(ctx: DealContext, values: Partial<Deal>) {
  await ctx.tx.update(deals).set(values).where(eq(deals.id, ctx.deal.id));
}

export async function updateProperty(ctx: DealContext, values: Partial<Property>) {
  await ctx.tx.update(properties).set(values).where(eq(properties.id, ctx.property.id));
}

/** "Cleared: 2765 Walnut Dr" style toast text. */
export function toast(verb: string, ctx: DealContext): string {
  return `${verb}: ${ctx.property.address}`;
}

/** Validate input with a Zod schema, or stop with the first error. */
export function parse<S extends z.ZodType>(schema: S, input: unknown): z.output<S> {
  const result = schema.safeParse(input);
  if (!result.success) throw new ActionError(firstError(result.error));
  return result.data;
}

/** Set the deal's next step and write `next_step_set`. Priya's steps are marked as hers. */
export async function writeNextStep(ctx: DealContext, text: string, due: string) {
  const assignedBy = ctx.user.role === "manager" ? ctx.user.id : null;
  await updateDeal(ctx, { nextStepText: text, nextStepDue: due, nextStepAssignedBy: assignedBy });
  await addEvent(ctx, { dealId: ctx.deal.id, type: "next_step_set", body: text, dueDate: due });
}
