// Daily cron ping (SPEC 15): keeps the free Supabase database from pausing.
import { sql } from "@/lib/db/client";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Unauthorized", { status: 401 });
  }
  await sql`select 1`;
  return Response.json({ ok: true });
}
