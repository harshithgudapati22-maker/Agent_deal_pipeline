// Day-End Report (SPEC 9.9): everything that happened on one agent's deals on one day,
// with who did it, plus the agent's end-of-day note.
import Link from "next/link";
import { AlertTag } from "@/components/deal/badges";
import { PageFrame, PageHeader, Panel } from "@/components/layout/page";
import { ReportControls } from "@/components/report/report-controls";
import { ReportSection } from "@/components/report/report-section";
import { requireManagerPage } from "@/lib/auth";
import { getNow } from "@/lib/now";
import { formatEventTime, formatLongDate, moneyShort } from "@/lib/rules/format";
import { loadReport } from "@/lib/screens/report";

function NoteBox({ state, body, at, now }: { state: string; body?: string; at?: Date; now: Date }) {
  if (state === "written" && body && at) {
    return (
      <Panel className="mb-5 px-4 py-3">
        <p className="mb-1 text-sm font-semibold text-ink-2">End-of-day note · {formatEventTime(at, now)}</p>
        <blockquote className="border-l-4 border-mustard pl-3 text-ink">“{body}”</blockquote>
      </Panel>
    );
  }
  if (state === "missing") {
    return <Panel className="mb-5 border-alert-red-line bg-alert-red px-4 py-3 font-semibold text-alert-red-ink">Note missing</Panel>;
  }
  if (state === "not_expected") {
    return <Panel className="mb-5 px-4 py-3 text-ink-2">No end-of-day note expected on weekends.</Panel>;
  }
  return <Panel className="mb-5 px-4 py-3 text-ink-2">Note due at 5:00 PM</Panel>;
}

function NumberCard({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <Panel className="px-4 py-3">
      <p className="text-sm text-ink-2">{label}</p>
      <p className="text-2xl font-bold">{value}</p>
      {sub && <p className="text-sm text-ink-2">{sub}</p>}
    </Panel>
  );
}

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ agent?: string; date?: string }> }) {
  const user = await requireManagerPage();
  const now = await getNow();
  const params = await searchParams;
  const data = await loadReport(user, now, params.agent, params.date);
  const { report } = data;
  const c = report.counts;
  const status = report.isToday && !report.isFinal ? "Today so far (final at 5:00 PM)" : report.isToday ? "Today · final" : "Final";

  return (
    <PageFrame width="reading">
      <PageHeader title="Day-End Report" subtitle={`${data.agent.name} · ${formatLongDate(data.date)} · ${status}`} />
      <ReportControls
        agents={data.fieldAgents.map((a) => ({ id: a.id, name: a.label ?? a.name }))}
        agentId={data.agent.id}
        date={data.date}
        today={data.today}
      />

      <NoteBox state={data.noteState} body={data.note?.body} at={data.note?.createdAt} now={now} />

      <p className="mb-5 text-[17px] text-ink">{data.sentence}</p>

      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
        <NumberCard label="New deals" value={c.newDeals} />
        <NumberCard label="Moved forward" value={c.movedForward} />
        <NumberCard label="Moved back" value={c.movedBack} />
        <NumberCard label="Closed" value={c.closed} sub={c.closed ? moneyShort(c.closedValue) : undefined} />
        <NumberCard label="Died" value={c.died} />
        <NumberCard
          label="Next steps"
          value={`${c.stepsDone} done`}
          sub={report.isFinal ? `${c.stepsNotDone} missed` : `${c.stepsNotDone} still due`}
        />
      </div>

      <ReportSection title="Stage moves" rows={data.rows.stageMoves} />
      <ReportSection title="Closed today" rows={data.rows.closed} />
      <ReportSection title="Died today" rows={data.rows.died} />
      <ReportSection title="Updates" rows={data.rows.updates} />
      <ReportSection
        title="Still open"
        rows={[]}
        count={data.stepsDue.length}
        extra={
          <div className="space-y-2">
            {data.stepsDue.length ? (
              <ul className="space-y-1">
                {data.stepsDue.map((s) => (
                  <li key={s.dealId}>
                    <Link href={`/deals/${s.dealId}`} className="font-semibold underline-offset-2 hover:underline">{s.address}</Link>
                    <span className="text-ink-2"> · {s.text} · {report.isFinal ? "missed" : "still due"}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-ink-2">No next steps left open for this day.</p>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-sm text-ink-2">Alerts now:</span>
              {data.alertCounts.map(([a, n]) => (
                <AlertTag key={a} type={a} suffix={`· ${n}`} />
              ))}
            </div>
          </div>
        }
      />
      <ReportSection title="Priya's flags" rows={data.flagRows.map((f) => ({ ...f.row, status: f.status }))} />
    </PageFrame>
  );
}
