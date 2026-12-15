"use server";
// Demo clock and Reset (SPEC 5.4 and Section 11). Forward only.
import { userForAction } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { appSettings } from "@/lib/db/schema";
import { getDemoOffset } from "@/lib/now";
import { advanceOffset, offsetForJumpTo5pm } from "@/lib/rules/time";
import { DEMO_OFFSET_KEY, loadSeed } from "@/lib/seed/load-seed";
import { failure, revalidateAll, type ActionResult } from "./run";

const ALLOWED_STEPS = [60, 24 * 60]; // +1 hour, +1 day

async function saveOffset(minutes: number) {
  await db
    .insert(appSettings)
    .values({ key: DEMO_OFFSET_KEY, value: String(minutes) })
    .onConflictDoUpdate({ target: appSettings.key, set: { value: String(minutes) } });
}

export async function demoAdvance(minutes: number): Promise<ActionResult> {
  try {
    await userForAction();
    if (!ALLOWED_STEPS.includes(minutes)) return { ok: false, error: "The clock moves by an hour or a day." };
    await saveOffset(advanceOffset(await getDemoOffset(), minutes));
    revalidateAll();
    return { ok: true, message: minutes === 60 ? "Clock moved forward 1 hour" : "Clock moved forward 1 day" };
  } catch (error) {
    return failure(error);
  }
}

export async function demoJumpTo5pm(): Promise<ActionResult> {
  try {
    await userForAction();
    const current = await getDemoOffset();
    const next = offsetForJumpTo5pm(new Date(), current);
    if (next === current) return { ok: true, message: "It's already past 5:00 PM" };
    await saveOffset(next);
    revalidateAll();
    return { ok: true, message: "Clock moved to 5:00 PM" };
  } catch (error) {
    return failure(error);
  }
}

/** Reload the seed from the real time now. Open to anyone on the landing page too. */
export async function demoReset(): Promise<ActionResult> {
  await loadSeed(db, new Date());
  revalidateAll();
  return { ok: true, message: "Demo reset" };
}
