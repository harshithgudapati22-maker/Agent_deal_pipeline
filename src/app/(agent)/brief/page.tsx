// Daily Brief (SPEC 9.3): the agent's home. One column, sections in a fixed order.
import Link from "next/link";
import { PipelineChart } from "@/components/brief/pipeline-chart";
import { AlertTag, StageBadge } from "@/components/deal/badges";
import { DealLine } from "@/components/deal/deal-line";
import { EodButton, RowButtons, RowLink } from "@/components/deal/row-bits";
import { EmptyLine, PageFrame, PageHeader, Panel, Section } from "@/components/layout/page";
import { getAgentDay } from "@/lib/agent-day";
import { requireAgentPage } from "@/lib/auth";
import { getNow } from "@/lib/now";
import { ALERT_ORDER } from "@/lib/rules/alerts";
import { daysLeftText, formatDate, formatEventTime, formatLongDate, moneyShort, plural } from "@/lib/rules/format";
import { todayET } from "@/lib/rules/time";
import { loadBrief, type PriyaItem } from "@/lib/screens/brief";

export default async function BriefPage() {
  const user = await requireAgentPage();
  const now = await getNow();
  const today = todayET(now);
  const [brief, day] = await Promise.all([loadBrief(user, now), getAgentDay(user, now)]);
  const overdue = brief.alertCounts.overdue;
  const subtitle = `${formatLongDate(today)} · ${plural(brief.dueToday.length, "follow-up")} today, ${overdue} overdue, ${brief.closingThisWeek.length} closing this week`;
  const showPriya = brief.priya.length > 0 || day.missingNoteDate;

  return (
    <PageFrame width="reading">
      <PageHeader title="Daily Brief" subtitle={subtitle} />

      {showPriya && (
        <Section title="From Priya">
          <div className="space-y-2">
            {day.missingNoteDate && (
              <Panel className="flex flex-wrap items-center justify-between gap-3 border-alert-red-line bg-alert-red px-4 py-3">
                <span className="text-alert-red-ink">
                  <span className="font-semibold">End-of-day note missing</span> for {formatDate(day.missingNoteDate)}.
                </span>
                <EodButton workDate={day.missingNoteDate} />
              </Panel>
            )}
            {brief.priya.map((item) => (
              <PriyaRow key={item.key} item={item} now={now} />
            ))}
          </div>
        </Section>
      )}

      <Section title="Due today">
        {brief.dueToday.length === 0 ? (
          <EmptyLine>
            Nothing due today. <Link href="/queue?alert=stale" className="font-semibold underline">See stale deals →</Link>
          </EmptyLine>
        ) : (
          <div className="space-y-2">
            {brief.dueToday.map((v) => (
              <DealLine
                key={v.deal.id}
                view={v}
                colored={false}
                detail={
                  <>
                    {v.deal.nextStepText} <span className="text-ink-2">· {v.deal.sellerName}</span>
                  </>
                }
                buttons={["done", "reschedule"]}
              />
            ))}
          </div>
        )}
      </Section>

      <Section title="Needs attention" action={<Link href="/queue" className="inline-flex items-center text-sm font-semibold text-ink underline-offset-2 hover:underline max-md:min-h-11">Open Action Queue →</Link>}>
        {brief.needingCount === 0 ? (
          <EmptyLine>All clear. Nothing needs you right now.</EmptyLine>
        ) : (
          <>
            <div className="mb-3 flex flex-wrap gap-2">
              {ALERT_ORDER.filter((a) => brief.alertCounts[a] > 0).map((a) => (
                <Link key={a} href={`/queue?alert=${a}`} className="flex items-center rounded-md hover:opacity-80 max-md:min-h-11">
                  <AlertTag type={a} suffix={`· ${brief.alertCounts[a]}`} />
                </Link>
              ))}
            </div>
            <div className="space-y-2">
              {brief.topUrgent.map((v) => (
                <DealLine key={v.deal.id} view={v} detail={<span className="text-ink-2">{v.deal.nextStepText ?? "No next step"}</span>} />
              ))}
            </div>
          </>
        )}
      </Section>

      <Section title="Closing this week">
        {brief.closingThisWeek.length === 0 ? (
          <EmptyLine>Nothing closing in the next 7 days.</EmptyLine>
        ) : (
          <Panel className="divide-y divide-line">
            {brief.closingThisWeek.map((v) => (
              <RowLink key={v.deal.id} href={`/deals/${v.deal.id}`} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-page">
                <span className="font-semibold">{v.property.address}</span>
                <StageBadge stage={v.deal.stage} />
                <span className="ml-auto text-ink-2">
                  {formatDate(v.deal.expectedCloseDate!)} · {daysLeftText(v.deal.expectedCloseDate!, today)}
                </span>
              </RowLink>
            ))}
          </Panel>
        )}
      </Section>

      <Section title="Numbers">
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <Tile label="Open deals" value={String(brief.numbers.openCount)} />
          <Tile label="Pipeline value" value={moneyShort(brief.numbers.pipelineValue)} />
          <Tile label="Under contract" value={String(brief.numbers.underContractCount)} sub={moneyShort(brief.numbers.underContractValue)} />
          <Tile label="Closed this month" value={String(brief.numbers.closedCount)} sub={moneyShort(brief.numbers.closedValue)} />
        </div>
      </Section>

      <Section title="My pipeline">
        <Panel className="p-4">
          <PipelineChart rows={brief.pipeline} />
        </Panel>
      </Section>
    </PageFrame>
  );
}

function Tile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Panel className="px-4 py-3">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="text-2xl font-bold text-ink">
        {value}
        {sub && <span className="ml-2 text-base font-semibold text-ink-2">{sub}</span>}
      </p>
    </Panel>
  );
}

function PriyaRow({ item, now }: { item: PriyaItem; now: Date }) {
  const flag = item.kind === "flag";
  return (
    <RowLink
      href={`/deals/${item.deal.id}`}
      className={`rounded-xl border px-4 py-3 ${flag ? "border-mustard-line bg-mustard-tint" : "border-line bg-white"}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">{item.deal.address}</span>
            <span className="text-ink-2">{item.deal.city}</span>
            {flag && <AlertTag type="manager_flag" />}
          </p>
          <p>
            <span className="font-medium">Priya: {item.title}</span>
            {item.detail && <span className="text-ink-2"> · {item.quoted ? `“${item.detail}”` : item.detail}</span>}
          </p>
          <p className="text-sm text-ink-2">{formatEventTime(item.at, now)}</p>
        </div>
        <RowButtons deal={item.deal} buttons={[flag ? "acknowledge" : "open"]} />
      </div>
    </RowLink>
  );
}
