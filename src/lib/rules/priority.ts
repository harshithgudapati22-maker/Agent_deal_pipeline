// Deal value and the "Most urgent" sort (SPEC 4.2 and 6.7). Pure.
import type { DealStatus } from "./alerts";

export type ValueKind = "contract" | "offer" | "asking";

export type DealValue = { amount: number; kind: ValueKind | null };

/** Contract price, else offer price, else asking (list) price. */
export function dealValue(
  deal: { contractPrice: number | null; offerPrice: number | null },
  property: { listPrice: number | null },
): DealValue {
  if (deal.contractPrice) return { amount: deal.contractPrice, kind: "contract" };
  if (deal.offerPrice) return { amount: deal.offerPrice, kind: "offer" };
  if (property.listPrice) return { amount: property.listPrice, kind: "asking" };
  return { amount: 0, kind: null };
}

export type Rankable = { status: DealStatus; value: number };

/**
 * Bucket and in-bucket order for one deal. Lower sorts first.
 * 1 manager flag, 2 overdue (most days first), 3 due today,
 * 4 closing within 7 days (soonest first), 5 stale (most past limit first), 6 the rest.
 */
export function urgencyRank(status: DealStatus): [number, number] {
  if (status.alerts.includes("manager_flag")) return [1, 0];
  if (status.alerts.includes("overdue")) return [2, -status.daysOverdue];
  if (status.dueToday) return [3, 0];
  if (status.closingThisWeek) return [4, status.daysToClose ?? 0];
  if (status.alerts.includes("stale")) return [5, -status.daysPastLimit];
  return [6, 0];
}

/** Compare for "Most urgent". Ties go to the higher value. */
export function compareMostUrgent(a: Rankable, b: Rankable): number {
  const [aBucket, aOrder] = urgencyRank(a.status);
  const [bBucket, bOrder] = urgencyRank(b.status);
  if (aBucket !== bBucket) return aBucket - bBucket;
  if (aOrder !== bOrder) return aOrder - bOrder;
  return b.value - a.value;
}

export function sortMostUrgent<T extends Rankable>(items: T[]): T[] {
  return [...items].sort(compareMostUrgent);
}
