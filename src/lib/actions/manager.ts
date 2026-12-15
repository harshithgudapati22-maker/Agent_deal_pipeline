"use server";
// Manager-only actions: flag and reassign (SPEC Section 8).
import { eq } from "drizzle-orm";
import { agents } from "@/lib/db/schema";
import { isOpen } from "@/lib/rules/stages";
import { flagSchema, reassignSchema } from "@/lib/validation";
import { ActionError, addEvent, parse, toast, updateDeal, withDeal, type ActionResult } from "./run";

/** Flag a deal as priority. Replaces any existing flag. */
export async function flagDeal(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(
    dealId,
    async (ctx) => {
      if (!isOpen(ctx.deal.stage)) throw new ActionError("Only open deals can be flagged.");
      const { note } = parse(flagSchema, input);
      await updateDeal(ctx, { flagNote: note, flagAt: ctx.now, flagAcknowledgedAt: null });
      await addEvent(ctx, { dealId, type: "priority_flag", body: note });
      return toast("Flagged", ctx);
    },
    { role: "manager" },
  );
}

/** Move a deal to another agent. History: "Reassigned from Daniel to Alex by Priya." */
export async function reassignDeal(dealId: string, input: unknown): Promise<ActionResult> {
  return withDeal(
    dealId,
    async (ctx) => {
      const { agentId, reason } = parse(reassignSchema, input);
      const [agent] = await ctx.tx.select().from(agents).where(eq(agents.id, agentId));
      if (!agent || agent.role !== "agent") throw new ActionError("Pick Daniel or Alex.");
      if (agent.id === ctx.deal.agentId) throw new ActionError(`This deal is already ${agent.name}'s.`);

      await updateDeal(ctx, { agentId: agent.id, agentAssignedAt: ctx.now, agentLastViewedAt: null });
      await addEvent(ctx, {
        dealId,
        type: "reassigned",
        field: "agent_id",
        oldValue: ctx.deal.agentId,
        newValue: agent.id,
        body: reason,
      });
      return `Reassigned to ${agent.name}: ${ctx.property.address}`;
    },
    { role: "manager" },
  );
}
