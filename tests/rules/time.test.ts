import { describe, expect, it } from "vitest";
import {
  advanceOffset,
  applyOffset,
  atTimeET,
  daysBetween,
  isAfterHours,
  offsetForJumpTo5pm,
  todayET,
  workdayEnd,
} from "@/lib/rules/time";

describe("todayET", () => {
  it("uses the Eastern date around midnight", () => {
    // 11:30 PM Eastern on Dec 14 is already Dec 15 in UTC.
    expect(todayET(new Date("2026-12-15T04:30:00Z"))).toBe("2026-12-14");
    expect(todayET(new Date("2026-12-15T05:30:00Z"))).toBe("2026-12-15");
  });

  it("handles the daylight-saving change (Nov 1 2026, clocks fall back)", () => {
    // EDT (UTC-4) before the change, EST (UTC-5) after.
    expect(todayET(new Date("2026-11-01T03:59:00Z"))).toBe("2026-10-31");
    expect(todayET(new Date("2026-11-01T04:00:00Z"))).toBe("2026-11-01");
    expect(todayET(new Date("2026-11-02T04:59:00Z"))).toBe("2026-11-01");
    expect(todayET(new Date("2026-11-02T05:00:00Z"))).toBe("2026-11-02");
  });

  it("handles the spring-forward change (Mar 8 2026)", () => {
    expect(todayET(new Date("2026-03-08T04:59:00Z"))).toBe("2026-03-07");
    expect(todayET(new Date("2026-03-08T05:00:00Z"))).toBe("2026-03-08");
    expect(daysBetween("2026-03-07", "2026-03-09")).toBe(2);
  });
});

describe("isAfterHours", () => {
  const at = (h: number, m: number) => atTimeET("2026-12-14", h, m);
  it("marks before 9:00 and from 17:00 as after hours", () => {
    expect(isAfterHours(at(8, 59))).toBe(true);
    expect(isAfterHours(at(9, 0))).toBe(false);
    expect(isAfterHours(at(16, 59))).toBe(false);
    expect(isAfterHours(at(17, 0))).toBe(true);
  });
});

describe("demo clock", () => {
  const real = atTimeET("2026-12-14", 10, 0);

  it("getNow adds the offset", () => {
    expect(applyOffset(real, 90).getTime()).toBe(atTimeET("2026-12-14", 11, 30).getTime());
  });

  it("never lets the offset go down", () => {
    expect(advanceOffset(60, 60)).toBe(120);
    expect(advanceOffset(60, -30)).toBe(60);
    expect(advanceOffset(60, 0)).toBe(60);
  });

  it("jumps to 5 PM today", () => {
    const offset = offsetForJumpTo5pm(real, 0);
    expect(applyOffset(real, offset).getTime()).toBe(workdayEnd("2026-12-14").getTime());
  });

  it("does nothing on Jump to 5 PM after 5 PM", () => {
    const evening = atTimeET("2026-12-14", 18, 0);
    expect(offsetForJumpTo5pm(evening, 0)).toBe(0);
    expect(offsetForJumpTo5pm(real, 8 * 60)).toBe(8 * 60);
  });
});
