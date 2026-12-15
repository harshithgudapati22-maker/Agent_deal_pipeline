// Action Queue (SPEC 9.4): every deal that slipped, grouped by its worst alert,
// each with the buttons most likely to fix it.
import Link from "next/link";
import { AlertTag } from "@/components/deal/badges";
import { DealLine } from "@/components/deal/deal-line";
import { EodButton, type RowButton } from "@/components/deal/row-bits";
import { EmptyLine, PageFrame, PageHeader, Panel, Section } from "@/components/layout/page";
import { getAgentDay } from "@/lib/agent-day";
import { requireAgentPage } from "@/lib/auth";
import { getNow } from "@/lib/now";
import { ALERT_LABELS, ALERT_ORDER, type AlertType } from "@/lib/rules/alerts";
import { formatDate, plural } from "@/lib/rules/format";
import { alertReason, loadQueue } from "@/lib/screens/queue";
import { cn } from "@/lib/utils";

const BUTTONS: Record<AlertType, RowButton[]> = {
  manager_flag: ["acknowledge", "open"],
  overdue: ["done", "reschedule", "snooze"],
  closing_passed: ["close_date", "close", "open"],
  stale: ["note", "next_step", "snooze"],
  no_next_step: ["next_step"],
};

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      aria-current={active ? "true" : undefined}
      className={cn(
        "inline-flex h-9 items-center rounded-full border px-3 text-sm font-medium",
        active ? "border-mustard bg-mustard-tint text-mustard-ink" : "border-line bg-white text-ink hover:border-line-strong",
      )}
    >
      {children}
    </Link>
  );
}

export default async function QueuePage({ searchParams }: { searchParams: Promise<{ alert?: string }> }) {
  const user = await requireAgentPage();
  const now = await getNow();
  const { alert } = await searchParams;
  const filter = ALERT_ORDER.includes(alert as AlertType) ? (alert as AlertType) : null;
  const [queue, day] = await Promise.all([loadQueue(user, now, filter), getAgentDay(user, now)]);
  const nothing = queue.needingCount === 0 && !day.missingNoteDate;

  return (
    <PageFrame width="reading">
      <PageHeader
        title="Action Queue"
        subtitle={queue.needingCount ? `${plural(queue.needingCount, "deal")} need${queue.needingCount === 1 ? "s" : ""} you` : "Nothing needs you right now"}
      />

      <nav className="mb-6 flex flex-wrap gap-2" aria-label="Filter by alert">
        <Chip href="/queue" active={!filter}>All · {queue.needingCount}</Chip>
        {ALERT_ORDER.map((a) => (
          <Chip key={a} href={`/queue?alert=${a}`} active={filter === a}>
            {ALERT_LABELS[a]} · {queue.counts[a]}
          </Chip>
        ))}
      </nav>

      {nothing && (
        <EmptyLine>
          All clear. Nothing needs you right now. <Link href="/brief" className="font-semibold underline">Back to the Daily Brief →</Link>
        </EmptyLine>
      )}

      {day.missingNoteDate && !filter && (
        <Section title="End-of-day note missing">
          <Panel className="flex flex-wrap items-center justify-between gap-3 border-alert-red-line bg-alert-red px-4 py-3">
            <span className="text-alert-red-ink">Your note for {formatDate(day.missingNoteDate)} isn&apos;t written yet. It was due at 5:00 PM.</span>
            <EodButton workDate={day.missingNoteDate} />
          </Panel>
        </Section>
      )}

      {queue.groups.map((group) => (
        <Section key={group.alert} title={<span className="flex items-center gap-2"><AlertTag type={group.alert} /> <span>{group.views.length}</span></span>}>
          <div className="space-y-2">
            {group.views.map((v) => (
              <DealLine
                key={v.deal.id}
                view={v}
                skipTag={group.alert}
                detail={alertReason(v, group.alert)}
                buttons={BUTTONS[group.alert]}
              />
            ))}
          </div>
        </Section>
      ))}

      {queue.snoozed.length > 0 && (
        <details className="group mt-4">
          <summary className="mb-3 cursor-pointer list-none text-[17px] font-semibold text-ink">
            <span className="mr-1 inline-block transition group-open:rotate-90">›</span> Snoozed ({queue.snoozed.length})
          </summary>
          <div className="space-y-2">
            {queue.snoozed.map((v) => (
              <DealLine
                key={v.deal.id}
                view={v}
                colored={false}
                detail={
                  <span className="text-ink-2">
                    Hidden until {formatDate(v.deal.snoozeUntil!)}: {v.status.snoozedAlerts.map((a) => ALERT_LABELS[a]).join(", ") || "no alerts right now"} · “{v.deal.snoozeReason}”
                  </span>
                }
                buttons={["unsnooze"]}
              />
            ))}
          </div>
        </details>
      )}
    </PageFrame>
  );
}
