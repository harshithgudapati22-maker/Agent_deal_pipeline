import { describe, expect, it } from "vitest";
import type { DealStatus } from "@/lib/rules/alerts";
import { dealValue, sortMostUrgent } from "@/lib/rules/priority";

function status(overrides: Partial<DealStatus> = {}): DealStatus {
  return {
    alerts: [],
    snoozedAlerts: [],
    worst: null,
    dueToday: false,
    closingThisWeek: false,
    daysIdle: 0,
    staleLimit: 3,
    daysPastLimit: 0,
    daysOverdue: 0,
    daysToClose: null,
    ...overrides,
  };
}

describe("dealValue", () => {
  it("picks contract, then offer, then list price", () => {
    expect(dealValue({ contractPrice: 178000, offerPrice: 170000 }, { listPrice: 200000 })).toEqual({
      amount: 178000,
      kind: "contract",
    });
    expect(dealValue({ contractPrice: null, offerPrice: 170000 }, { listPrice: 200000 })).toEqual({
      amount: 170000,
      kind: "offer",
    });
    expect(dealValue({ contractPrice: null, offerPrice: null }, { listPrice: 200000 })).toEqual({
      amount: 200000,
      kind: "asking",
    });
  });
});

describe("sortMostUrgent", () => {
  it("orders flag, overdue, due today, closing soon, stale, rest", () => {
    const items = [
      { name: "rest", value: 900, status: status() },
      { name: "stale", value: 100, status: status({ alerts: ["stale"], daysPastLimit: 2 }) },
      { name: "closing", value: 100, status: status({ closingThisWeek: true, daysToClose: 3 }) },
      { name: "today", value: 100, status: status({ dueToday: true }) },
      { name: "overdue", value: 100, status: status({ alerts: ["overdue"], daysOverdue: 1 }) },
      { name: "flag", value: 100, status: status({ alerts: ["manager_flag"] }) },
    ];
    expect(sortMostUrgent(items).map((i) => i.name)).toEqual([
      "flag",
      "overdue",
      "today",
      "closing",
      "stale",
      "rest",
    ]);
  });

  it("puts most days overdue first, soonest closing first, most past limit first", () => {
    const items = [
      { name: "overdue1", value: 1, status: status({ alerts: ["overdue"], daysOverdue: 1 }) },
      { name: "overdue4", value: 1, status: status({ alerts: ["overdue"], daysOverdue: 4 }) },
      { name: "close5", value: 1, status: status({ closingThisWeek: true, daysToClose: 5 }) },
      { name: "close2", value: 1, status: status({ closingThisWeek: true, daysToClose: 2 }) },
      { name: "stale1", value: 1, status: status({ alerts: ["stale"], daysPastLimit: 1 }) },
      { name: "stale6", value: 1, status: status({ alerts: ["stale"], daysPastLimit: 6 }) },
    ];
    expect(sortMostUrgent(items).map((i) => i.name)).toEqual([
      "overdue4",
      "overdue1",
      "close2",
      "close5",
      "stale6",
      "stale1",
    ]);
  });

  it("breaks ties by value, highest first", () => {
    const items = [
      { name: "low", value: 100000, status: status({ dueToday: true }) },
      { name: "high", value: 300000, status: status({ dueToday: true }) },
      { name: "mid", value: 200000, status: status({ dueToday: true }) },
    ];
    expect(sortMostUrgent(items).map((i) => i.name)).toEqual(["high", "mid", "low"]);
  });
});
