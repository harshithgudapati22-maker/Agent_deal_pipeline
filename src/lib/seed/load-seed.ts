// Loads the demo data into the database (SPEC Section 11).
// Used by `npm run db:seed` and by the Reset demo button.
import { sql as dsql } from "drizzle-orm";
import propertiesJson from "../../../data/properties.json";
import seedJson from "../../../data/closer-seed.json";
import type { Db } from "@/lib/db/client";
import { agents, appSettings, dealEvents, deals, eodNotes, properties } from "@/lib/db/schema";
import { buildSeed, type SeedFile, type SeedProperty } from "./build-seed";

export const DEMO_OFFSET_KEY = "demo_offset_minutes";

/** Wipe deals, history, notes and properties, then load the seed using the real time `realNow`. */
export async function loadSeed(db: Db, realNow: Date): Promise<void> {
  const rows = buildSeed(seedJson as unknown as SeedFile, propertiesJson as SeedProperty[], realNow);

  await db.transaction(async (tx) => {
    // The one place history is deleted: a full demo reset.
    await tx.delete(dealEvents);
    await tx.delete(eodNotes);
    await tx.delete(deals);
    await tx.delete(properties);
    await tx.execute(dsql`alter sequence deal_events_id_seq restart with 1`);
    await tx.execute(dsql`alter sequence eod_notes_id_seq restart with 1`);

    await tx
      .insert(appSettings)
      .values({ key: DEMO_OFFSET_KEY, value: "0" })
      .onConflictDoUpdate({ target: appSettings.key, set: { value: "0" } });

    for (const agent of rows.agents) {
      await tx.insert(agents).values(agent).onConflictDoUpdate({ target: agents.id, set: agent });
    }
    await tx.insert(properties).values(rows.properties);
    await tx.insert(deals).values(rows.deals);
    await tx.insert(dealEvents).values(rows.events);
    await tx.insert(eodNotes).values(rows.eodNotes);
  });
}
