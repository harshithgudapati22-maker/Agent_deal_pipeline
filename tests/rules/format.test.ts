import { describe, expect, it } from "vitest";
import {
  countOf,
  dueText,
  formatDate,
  formatEventTime,
  moneyExact,
  moneyShort,
  percentDown,
} from "@/lib/rules/format";
import { atTimeET } from "@/lib/rules/time";
import { NOW } from "../helpers";

describe("money", () => {
  it("shows exact money with commas", () => {
    expect(moneyExact(156000)).toBe("$156,000");
  });

  it("cuts short money, never rounding up", () => {
    expect(moneyShort(156000)).toBe("$156k");
    expect(moneyShort(4_590_000)).toBe("$4.5M");
    expect(moneyShort(999_999)).toBe("$999k");
    expect(moneyShort(1_999_999)).toBe("$1.9M");
    expect(moneyShort(2_000_000)).toBe("$2M");
    expect(moneyShort(953_000)).toBe("$953k");
  });
});

describe("percent", () => {
  it("rounds down", () => {
    expect(percentDown(28, 30)).toBe(93);
    expect(percentDown(2, 3)).toBe(66);
    expect(percentDown(1, 0)).toBe(0);
    expect(countOf(17, 22)).toBe("17 of 22 (77%)");
  });
});

describe("due text", () => {
  const today = "2026-12-14";
  it("describes due dates relative to today", () => {
    expect(dueText("2026-12-14", today)).toBe("due today");
    expect(dueText("2026-12-15", today)).toBe("tomorrow");
    expect(dueText("2026-12-16", today)).toBe("in 2 days");
    expect(dueText("2026-12-13", today)).toBe("1 day overdue");
    expect(dueText("2026-12-11", today)).toBe("3 days overdue");
  });
});

describe("times", () => {
  it("shows Today, Yesterday, then dates, in Eastern", () => {
    expect(formatEventTime(atTimeET("2026-12-14", 10, 15), NOW)).toBe("Today, 10:15 AM");
    expect(formatEventTime(atTimeET("2026-12-13", 16, 40), NOW)).toBe("Yesterday, 4:40 PM");
    expect(formatEventTime(atTimeET("2026-12-11", 19, 40), NOW)).toBe("Dec 11, 7:40 PM");
    expect(formatDate("2026-12-14")).toBe("Mon, Dec 14");
  });
});
