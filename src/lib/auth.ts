// Who is signed in, and what they may see (SPEC Section 2). Every page and action starts here.
import "server-only";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { db } from "@/lib/db/client";
import { agents, type Agent } from "@/lib/db/schema";

export const USER_COOKIE = "closer_user";

/** The signed-in user from the `closer_user` cookie, or null. */
export const getCurrentUser = cache(async (): Promise<Agent | null> => {
  const store = await cookies();
  const id = store.get(USER_COOKIE)?.value;
  if (!id) return null;
  const [user] = await db.select().from(agents).where(eq(agents.id, id));
  return user ?? null;
});

/** For pages: the user, or back to the landing page. */
export async function requireUser(): Promise<Agent> {
  const user = await getCurrentUser();
  if (!user) redirect("/");
  return user;
}

/** For pages only agents use. Managers go to their home. */
export async function requireAgentPage(): Promise<Agent> {
  const user = await requireUser();
  if (user.role !== "agent") redirect("/overview");
  return user;
}

/** For pages only the manager uses. Agents go to their home. */
export async function requireManagerPage(): Promise<Agent> {
  const user = await requireUser();
  if (user.role !== "manager") redirect("/brief");
  return user;
}

export class PermissionError extends Error {}

/** For actions: the user, or an error. */
export async function userForAction(): Promise<Agent> {
  const user = await getCurrentUser();
  if (!user) throw new PermissionError("Please pick a user on the first page.");
  return user;
}

/** Can this user see and change this deal? Agents only their own; the manager all. */
export function canAccessDeal(user: Agent, deal: { agentId: string }): boolean {
  return user.role === "manager" || deal.agentId === user.id;
}

/** Pages: a deal the user may not see is a 404. */
export function assertDealVisible(user: Agent, deal: { agentId: string } | undefined) {
  if (!deal || !canAccessDeal(user, deal)) notFound();
}

export function homePath(user: Pick<Agent, "role">): string {
  return user.role === "manager" ? "/overview" : "/brief";
}
