// Team Overview (SPEC 9.8): the manager's home.
import Link from "next/link";
import { PageFrame, PageHeader, Section } from "@/components/layout/page";
import { ByAgentTable, ClosingBox, DealFlow, StageTiles, StuckTable, YourRequests } from "@/components/overview/sections";
import { requireManagerPage } from "@/lib/auth";
import { getNow } from "@/lib/now";
import { moneyShort, plural } from "@/lib/rules/format";
import { todayET } from "@/lib/rules/time";
import { loadOverview, type Range } from "@/lib/screens/overview";
import { cn } from "@/lib/utils";

const RANGES: { key: Range; label: string }[] = [
  { key: "30", label: "Last 30 days" },
  { key: "90", label: "Last 90 days" },
  { key: "all", label: "All time" },
];

export default async function OverviewPage({ searchParams }: { searchParams: Promise<{ range?: string; stuck?: string }> }) {
  const user = await requireManagerPage();
  const now = await getNow();
  const params = await searchParams;
  const range: Range = params.range === "30" || params.range === "90" ? params.range : "all";
  const data = await loadOverview(user, now, range);
  const today = todayET(now);

  return (
    <PageFrame width="wide">
      <PageHeader
        title="Team Overview"
        subtitle={`${plural(data.openCount, "open deal")} · ${moneyShort(data.totalValue)} · ${data.needingCount} need attention`}
      />

      <Section title="Pipeline by stage">
        <StageTiles tiles={data.tiles} total={data.totalValue} />
      </Section>

      <Section title="Stuck deals">
        <StuckTable stuck={data.stuck} showAll={params.stuck === "all"} />
      </Section>

      <div className="mb-8 grid gap-4 md:grid-cols-2">
        <YourRequests flags={data.flags} steps={data.assignedSteps} done={data.doneRequests} today={today} now={now} />
        <ClosingBox views={data.closingThisWeek} today={today} />
      </div>

      <Section title="By agent">
        <ByAgentTable rows={data.byAgent} />
      </Section>

      <Section
        title="Deal flow"
        action={
          <nav className="flex gap-1" aria-label="Time range">
            {RANGES.map((r) => (
              <Link
                key={r.key}
                href={r.key === "all" ? "/overview" : `/overview?range=${r.key}`}
                aria-current={range === r.key ? "true" : undefined}
                className={cn("flex items-center rounded-full border px-3 py-1 text-sm max-md:min-h-11", range === r.key ? "border-mustard bg-mustard-tint font-semibold" : "border-line bg-white")}
              >
                {r.label}
              </Link>
            ))}
          </nav>
        }
      >
        <DealFlow steps={data.conversion} times={data.stageTimes} />
      </Section>
    </PageFrame>
  );
}
