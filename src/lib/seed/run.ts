// `npm run db:seed`: load data/closer-seed.json into the database.
import { config } from "dotenv";

config({ path: ".env.local" });
config();

async function main() {
  // Import after the env is loaded, because the client reads DATABASE_URL on import.
  const { db, sql } = await import("@/lib/db/client");
  const { loadSeed } = await import("./load-seed");
  const { count } = await import("drizzle-orm");
  const { deals, dealEvents } = await import("@/lib/db/schema");

  await loadSeed(db, new Date());
  const [d] = await db.select({ n: count() }).from(deals);
  const [e] = await db.select({ n: count() }).from(dealEvents);
  console.log(`Seed loaded: ${d.n} deals, ${e.n} history events.`);
  await sql.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
