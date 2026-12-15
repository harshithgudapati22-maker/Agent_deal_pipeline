"use server";
// Role picker log in and log out (SPEC Section 2). No passwords: this is a demo.
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getCurrentUser, homePath, USER_COOKIE } from "@/lib/auth";
import { db } from "@/lib/db/client";
import { agents } from "@/lib/db/schema";
import { getNow } from "@/lib/now";
import { todayET } from "@/lib/rules/time";
import { writeEodNote } from "./eod";
import type { ActionResult } from "./run";

export async function login(userId: string): Promise<void> {
  const [user] = await db.select().from(agents).where(eq(agents.id, userId));
  if (!user) redirect("/");
  const store = await cookies();
  store.set(USER_COOKIE, user.id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  redirect(homePath(user));
}

async function clearCookie() {
  const store = await cookies();
  store.delete(USER_COOKIE);
}

/** Log out. An agent may send today's end-of-day note with it. */
export async function logout(note?: string): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (user?.role === "agent" && note?.trim()) {
    const now = await getNow();
    const saved = await writeEodNote({ body: note, workDate: todayET(now) });
    if (!saved.ok) return saved;
  }
  await clearCookie();
  redirect("/");
}
