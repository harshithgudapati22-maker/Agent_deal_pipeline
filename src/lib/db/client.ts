// The database connection (Postgres via Drizzle). Reads DATABASE_URL.
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// One shared client per server process. `prepare: false` is required for
// Supabase's pooled connection (port 6543, transaction mode).
const globalForDb = globalThis as unknown as { closerSql?: postgres.Sql };

function makeClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return postgres(url, { prepare: false, max: 5 });
}

export const sql = globalForDb.closerSql ?? makeClient();
if (process.env.NODE_ENV !== "production") globalForDb.closerSql = sql;

export const db = drizzle(sql, { schema });
export type Db = typeof db;
export type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
