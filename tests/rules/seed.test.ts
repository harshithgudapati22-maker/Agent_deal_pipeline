import { describe, expect, it } from "vitest";
import propertiesJson from "../../data/properties.json";
import seedJson from "../../data/closer-seed.json";
import { getDealStatus, type AlertType } from "@/lib/rules/alerts";
import { isOpen } from "@/lib/rules/stages";
import { buildSeed, type SeedFile, type SeedProperty } from "@/lib/seed/build-seed";
import { NOW } from "../helpers";

describe("seed data", () => {
  // The seed was checked with "now" = 2:00 PM Eastern.
  const rows = buildSeed(seedJson as unknown as SeedFile, propertiesJson as SeedProperty[], NOW);
  const open = rows.deals.filter((d) => isOpen(d.stage));
  const statuses = open.map((d) => getDealStatus(d, rows.events.filter((e) => e.dealId === d.id), NOW));

  it("loads 30 deals, 26 of them open", () => {
    expect(rows.deals).toHaveLength(30);
    expect(open).toHaveLength(26);
  });

  it("has 9 deals needing attention, grouped by worst alert", () => {
    const needing = statuses.filter((s) => s.worst);
    expect(needing).toHaveLength(9);
    const byWorst: Partial<Record<AlertType, number>> = {};
    for (const s of needing) byWorst[s.worst!] = (byWorst[s.worst!] ?? 0) + 1;
    expect(byWorst).toEqual({ overdue: 3, closing_passed: 2, stale: 2, no_next_step: 1, manager_flag: 1 });
  });

  it("keeps every event in the past", () => {
    expect(rows.events.every((e) => e.at.getTime() <= NOW.getTime())).toBe(true);
  });
});
