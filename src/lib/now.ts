// getNow(): the app's only clock. Real time plus the shared demo offset (SPEC 5.4).
import "server-only";
import { eq } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { appSettings } from "@/lib/db/schema";
import { applyOffset } from "@/lib/rules/time";
import { DEMO_OFFSET_KEY } from "@/lib/seed/load-seed";

/** The shared demo clock offset, in minutes (0 when off). */
export const getDemoOffset = cache(async (): Promise<number> => {
  const [row] = await db.select().from(appSettings).where(eq(appSettings.key, DEMO_OFFSET_KEY));
  return row ? Number(row.value) || 0 : 0;
});

/**
 * The one source of "now" for business logic: real time + demo offset (SPEC 5.4).
 * Read once per request and pass it into the rules.
 */
export const getNow = cache(async (): Promise<Date> => {
  return applyOffset(new Date(), await getDemoOffset());
});
