"use server";
// End-of-day note (SPEC 5.3) and "viewed" tracking for From Priya.
import { and, eq } from "drizzle-orm";
import { getCurrentUser, PermissionError, userForAction } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { deals, eodNotes } from "@/lib/db/schema";
import { getNow } from "@/lib/now";
import { addDaysET, todayET } from "@/lib/rules/time";
import { eodSchema } from "@/lib/validation";
import { ActionError, failure, parse, revalidateAll, type ActionResult } from "./run";

/** Agents only: the note for today, or yesterday's if it's missing. */
export async function writeEodNote(input: unknown): Promise<ActionResult> {
  try {
    const user = await userForAction();
    if (user.role !== "agent") throw new PermissionError("Only agents write end-of-day notes.");
    const now = await getNow();
    const { body, workDate } = parse(eodSchema, input);
    const today = todayET(now);
    if (workDate !== today && workDate !== addDaysET(today, -1)) {
      throw new ActionError("You can write today's note, or yesterday's if it's missing.");
    }
    const [existing] = await db
      .select()
      .from(eodNotes)
      .where(and(eq(eodNotes.agentId, user.id), eq(eodNotes.workDate, workDate)));
    if (existing) throw new ActionError("That day's note is already written.");

    await db.insert(eodNotes).values({ agentId: user.id, workDate, body, createdAt: now });
    revalidateAll();
    return { ok: true, message: "End-of-day note saved" };
  } catch (error) {
    return failure(error);
  }
}

/** The assigned agent opened the Deal page. Drives "From Priya". Not a deal change, so no history row. */
export async function markDealViewed(dealId: string): Promise<void> {
  const user = await getCurrentUser();
  if (!user || user.role !== "agent") return;
  const now = await getNow();
  await db
    .update(deals)
    .set({ agentLastViewedAt: now })
    .where(and(eq(deals.id, dealId), eq(deals.agentId, user.id)));
}
