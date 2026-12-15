// Team Overview sections (SPEC 9.8).
import { Check } from "lucide-react";
import Link from "next/link";
import { AgentInitial, StageBadge, stageAccent } from "@/components/deal/badges";
import { RowLink } from "@/components/deal/row-bits";
import { Panel } from "@/components/layout/page";
import type { DealView } from "@/lib/deal-view";
import type { ConversionStep, StageTime } from "@/lib/rules/flow";
import { countOf, daysLeftText, dueText, formatDate, formatEventTime, moneyShort, percentDown, plural } from "@/lib/rules/format";
import type { EodState } from "@/lib/rules/report";
import { STAGE_LABELS, type Stage } from "@/lib/rules/stages";
import type { DoneRequest, StuckDeal } from "@/lib/screens/overview";
import { cn } from "@/lib/utils";

export function StageTiles({ tiles, total }: { tiles: { stage: Stage; count: number; value: number }[]; total: number }) {
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
      {tiles.map((t) => {
        const share = percentDown(t.value, total);
        return (
          <Link
            key={t.stage}
            href={`/team-deals?stage=${t.stage}`}
            className="rounded-xl border border-line border-t-4 bg-white p-3 hover:shadow-sm"
            style={{ borderTopColor: stageAccent(t.stage) }}
          >
            <p className="text-sm text-ink-2">{STAGE_LABELS[t.stage]}</p>
            <p className="text-2xl font-bold">{t.count}</p>
            <p className="font-semibold">{moneyShort(t.value)}</p>
            <div className="mt-2 h-1.5 rounded-full bg-secondary" aria-hidden>
              <div className="h-1.5 rounded-full" style={{ width: `${share}%`, backgroundColor: stageAccent(t.stage) }} />
            </div>
            <p className="mt-1 text-xs text-ink-2">{share}% of value</p>
          </Link>
        );
      })}
    </div>
  );
}

export function StuckTable({ stuck, showAll }: { stuck: StuckDeal[]; showAll: boolean }) {
  const rows = showAll ? stuck : stuck.slice(0, 10);
  if (!stuck.length) return <p className="rounded-xl border border-dashed border-line bg-white/60 px-4 py-4 text-ink-2">Nothing is stuck. Every deal has recent work and no overdue steps.</p>;
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-[#F3EFE6] text-left text-xs tracking-wide text-ink-2 uppercase">
          <tr>
            <th className="px-3 py-2">Deal</th>
            <th className="px-3 py-2">Agent</th>
            <th className="px-3 py-2">Stage</th>
            <th className="px-3 py-2">Why</th>
            <th className="px-3 py-2 text-right">Past limit</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((s) => (
            <tr key={s.view.deal.id} className="border-t border-line align-top hover:bg-page">
              <td className="px-3 py-2">
                <Link href={`/deals/${s.view.deal.id}`} className="font-semibold underline-offset-2 hover:underline">{s.view.property.address}</Link>
                <span className="block text-ink-2">{s.view.property.city}</span>
              </td>
              <td className="px-3 py-2">{s.view.agentName}</td>
              <td className="px-3 py-2"><StageBadge stage={s.view.deal.stage} dots={false} /></td>
              <td className="px-3 py-2">
                {s.why.map((w) => <span key={w} className="block">{w}</span>)}
                {s.snoozedBy && <span className="block text-ink-2 italic">snoozed by {s.snoozedBy}</span>}
              </td>
              <td className="px-3 py-2 text-right font-semibold whitespace-nowrap">{plural(s.pastLimit, "day")}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {stuck.length > 10 && (
        <div className="border-t border-line px-3 py-2 text-right">
          <Link href={showAll ? "/overview" : "/overview?stuck=all"} className="text-sm font-semibold underline">
            {showAll ? "Show top 10" : `View all ${stuck.length}`}
          </Link>
        </div>
      )}
    </Panel>
  );
}

function stepStatus(v: DealView, today: string): string {
  if (!v.deal.nextStepDue) return "Open";
  if (v.deal.nextStepDue === today) return "Due today";
  if (v.deal.nextStepDue < today) return dueText(v.deal.nextStepDue, today);
  return "On time";
}

export function YourRequests({ flags, steps, done, today, now }: { flags: DealView[]; steps: DealView[]; done: DoneRequest[]; today: string; now: Date }) {
  const empty = !flags.length && !steps.length && !done.length;
  return (
    <Panel className="p-4">
      <h3 className="mb-2 font-semibold">Your requests</h3>
      {empty && <p className="text-ink-2">No flags or assigned steps right now.</p>}
      <ul className="divide-y divide-line">
        {flags.map((v) => (
          <li key={`f-${v.deal.id}`}>
            <RowLink href={`/deals/${v.deal.id}`} className="flex items-start justify-between gap-3 py-2">
              <span><span className="font-semibold">Flag</span> · {v.property.address}<span className="block text-sm text-ink-2">“{v.deal.flagNote}”</span></span>
              <span className={cn("shrink-0 text-sm font-semibold", v.deal.flagAcknowledgedAt ? "text-[#1E5B2A]" : "text-alert-red-ink")}>
                {v.deal.flagAcknowledgedAt ? "Acknowledged" : "Not acknowledged"}
              </span>
            </RowLink>
          </li>
        ))}
        {steps.map((v) => (
          <li key={`s-${v.deal.id}`}>
            <RowLink href={`/deals/${v.deal.id}`} className="flex items-start justify-between gap-3 py-2">
              <span><span className="font-semibold">Step</span> · {v.property.address}<span className="block text-sm text-ink-2">{v.deal.nextStepText}</span></span>
              <span className={cn("shrink-0 text-sm font-semibold", v.status.alerts.includes("overdue") && "text-alert-red-ink")}>{stepStatus(v, today)}</span>
            </RowLink>
          </li>
        ))}
        {done.map((d) => (
          <li key={`d-${d.dealId}-${d.at.getTime()}`}>
            <RowLink href={`/deals/${d.dealId}`} className="flex items-start justify-between gap-3 py-2">
              <span><span className="font-semibold">Step</span> · {d.address}<span className="block text-sm text-ink-2">{d.text}</span></span>
              <span className="shrink-0 text-sm font-semibold text-[#1E5B2A]"><Check className="inline size-3.5" /> Done {formatEventTime(d.at, now)}</span>
            </RowLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function ClosingBox({ views, today }: { views: DealView[]; today: string }) {
  return (
    <Panel className="p-4">
      <h3 className="mb-2 font-semibold">Closing this week</h3>
      {!views.length && <p className="text-ink-2">Nothing closing in the next 7 days.</p>}
      <ul className="divide-y divide-line">
        {views.map((v) => (
          <li key={v.deal.id}>
            <RowLink href={`/deals/${v.deal.id}`} className="flex flex-wrap items-center gap-2 py-2">
              <span className="font-semibold">{v.property.address}</span>
              <StageBadge stage={v.deal.stage} dots={false} />
              <AgentInitial name={v.agentName} />
              <span className="ml-auto text-sm text-ink-2">{formatDate(v.deal.expectedCloseDate!)} · {daysLeftText(v.deal.expectedCloseDate!, today)}</span>
            </RowLink>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

const NOTE_TEXT: Record<EodState, { text: string; cls: string }> = {
  written: { text: "✓ Written", cls: "text-[#1E5B2A]" },
  due: { text: "Due at 5:00 PM", cls: "text-ink-2" },
  missing: { text: "Missing", cls: "text-alert-red-ink font-semibold" },
  not_expected: { text: "Not expected (weekend)", cls: "text-ink-2" },
};

export function ByAgentTable({ rows }: { rows: { agent: { id: string; name: string; label: string | null }; openCount: number; value: number; needing: number; note: EodState }[] }) {
  return (
    <Panel className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead className="bg-[#F3EFE6] text-left text-xs tracking-wide text-ink-2 uppercase">
          <tr>
            <th className="px-3 py-2">Agent</th>
            <th className="px-3 py-2">Open deals</th>
            <th className="px-3 py-2">Value</th>
            <th className="px-3 py-2">Need attention</th>
            <th className="px-3 py-2">Today&apos;s end-of-day note</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.agent.id} className="border-t border-line">
              <td className="px-3 py-2 font-semibold">
                <Link href={`/team-deals?agent=${r.agent.id}`} className="underline-offset-2 hover:underline">{r.agent.label ?? r.agent.name}</Link>
              </td>
              <td className="px-3 py-2">{r.openCount}</td>
              <td className="px-3 py-2">{moneyShort(r.value)}</td>
              <td className="px-3 py-2">{r.needing}</td>
              <td className={cn("px-3 py-2", NOTE_TEXT[r.note].cls)}>
                <Link href={`/report?agent=${r.agent.id}`} className="underline-offset-2 hover:underline">{NOTE_TEXT[r.note].text}</Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

export function DealFlow({ steps, times }: { steps: ConversionStep[]; times: StageTime[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Panel className="p-4">
        <h3 className="mb-2 font-semibold">Conversion</h3>
        <ul className="space-y-1.5 text-sm">
          {steps.map((s) => (
            <li key={s.from}>
              <span className="font-semibold">{STAGE_LABELS[s.from]} → {STAGE_LABELS[s.to]}:</span>{" "}
              {s.entered ? countOf(s.converted, s.entered) : "no deals"}
              {s.stillIn > 0 && <span className="text-ink-2"> · {s.stillIn} still in {STAGE_LABELS[s.from]}</span>}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel className="p-4">
        <h3 className="mb-2 font-semibold">Average days in stage</h3>
        <ul className="space-y-1.5 text-sm">
          {times.map((t) => (
            <li key={t.stage} className={cn("flex justify-between gap-2 rounded px-1.5 py-0.5", t.bottleneck && "bg-alert-red text-alert-red-ink")}>
              <span>{STAGE_LABELS[t.stage]}</span>
              <span>
                {t.deals ? plural(t.avgDays, "day") : "—"} <span className="text-ink-2">· limit {t.limit}</span>
                {t.bottleneck && <span className="ml-1 font-semibold">Bottleneck</span>}
              </span>
            </li>
          ))}
        </ul>
      </Panel>
    </div>
  );
}
