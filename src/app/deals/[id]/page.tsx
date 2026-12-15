// Deal page (SPEC 9.6), shared by both roles. A deal the user may not see is a 404.
import { AlertTriangle } from "lucide-react";
import { AlertTag, DealTags, StageBadge } from "@/components/deal/badges";
import { AcknowledgeButton, BackLink, DealButtons, MarkViewed, NextStepButtons } from "@/components/deal-page/deal-actions";
import { History, type HistoryItem } from "@/components/deal-page/history";
import { NumbersPanel, ProgressPanel, PropertyPanel, SellerPanel } from "@/components/deal-page/side-panels";
import { PageFrame } from "@/components/layout/page";
import { requireUser } from "@/lib/auth";
import { getAllAgents, loadDealHistory, loadDealView } from "@/lib/db/queries";
import { toLite, type DealView } from "@/lib/deal-view";
import { getNow } from "@/lib/now";
import { describeEvent } from "@/lib/rules/describe";
import { dueText, formatDate, formatEventTime, formatEventTimeWithHours, moneyExact } from "@/lib/rules/format";
import { isOpen } from "@/lib/rules/stages";
import { todayET } from "@/lib/rules/time";
import { stageProgress } from "@/lib/screens/stage-progress";
import { cn } from "@/lib/utils";

const VALUE_WORD = { contract: "contract", offer: "offer", asking: "asking" } as const;

function NextStepBox({ view, today }: { view: DealView; today: string }) {
  const { deal, status } = view;
  const overdue = status.alerts.includes("overdue") || status.snoozedAlerts.includes("overdue");
  return (
    <section className={cn("rounded-xl border p-4", overdue ? "border-alert-red-line bg-alert-red" : "border-line bg-white")}>
      <h2 className="mb-1 text-sm font-semibold tracking-wide text-ink-2 uppercase">Next step</h2>
      {deal.nextStepText ? (
        <>
          <p className="text-lg font-semibold text-ink">{deal.nextStepText}</p>
          {deal.nextStepDue && (
            <p className={cn("mb-3", overdue ? "font-semibold text-alert-red-ink" : "text-ink-2")}>
              {overdue && <AlertTriangle className="mr-1 inline size-4" aria-hidden />}
              {formatDate(deal.nextStepDue)} · {dueText(deal.nextStepDue, today)}
              {deal.nextStepAssignedBy && " · set by Priya"}
            </p>
          )}
        </>
      ) : (
        <p className="mb-3 text-ink-2">No next step. Set one so this deal keeps moving.</p>
      )}
      {isOpen(deal.stage) && <NextStepButtons deal={toLite(view)} />}
    </section>
  );
}

function PriyaBox({ view, isAgent, now }: { view: DealView; isAgent: boolean; now: Date }) {
  const { deal } = view;
  if (!deal.flagAt) return null;
  return (
    <section className="rounded-xl border border-mustard-line bg-mustard-tint p-4 text-mustard-ink">
      <div className="mb-1 flex items-center gap-2">
        <h2 className="text-sm font-semibold tracking-wide uppercase">From Priya</h2>
        {!deal.flagAcknowledgedAt && <AlertTag type="manager_flag" />}
      </div>
      <p className="text-ink">“{deal.flagNote}”</p>
      <p className="mt-1 text-sm">
        Flagged {formatEventTime(deal.flagAt, now)}
        {deal.flagAcknowledgedAt && ` · Acknowledged ${formatEventTime(deal.flagAcknowledgedAt, now)}`}
      </p>
      {isAgent && !deal.flagAcknowledgedAt && <div className="mt-3"><AcknowledgeButton dealId={deal.id} /></div>}
    </section>
  );
}

export default async function DealPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser();
  const now = await getNow();
  const today = todayET(now);
  const view = await loadDealView(user, id, now); // 404 when the user may not see it
  const [events, agents] = await Promise.all([loadDealHistory(id), getAllAgents()]);
  const { deal, property, status } = view;
  const nameOf = (agentId: string) => agents.find((a) => a.id === agentId)?.name ?? agentId;
  const isManager = (agentId: string) => agents.find((a) => a.id === agentId)?.role === "manager";

  const history: HistoryItem[] = events.map((e) => {
    const text = describeEvent(e, nameOf);
    return {
      id: e.id,
      type: e.type,
      actorName: nameOf(e.actorId),
      actorIsManager: isManager(e.actorId),
      title: text.title,
      detail: text.detail,
      timeText: formatEventTimeWithHours(e.at, now),
    };
  });
  const steps = stageProgress(events, deal.stage, now);
  const canEdit = isOpen(deal.stage); // Closed and Dead are final: only Add note remains
  const isAssignedAgent = user.role === "agent" && deal.agentId === user.id;
  const valueWord = view.value.kind ? VALUE_WORD[view.value.kind] : "";

  return (
    <PageFrame width="wide" className="pb-28 md:pb-7">
      {isAssignedAgent && <MarkViewed dealId={deal.id} />}
      <BackLink role={user.role} />

      <header className="mb-6 flex flex-wrap items-start justify-between gap-4 md:pr-44">
        <div className="min-w-0 space-y-2">
          <h1 className="text-[28px] leading-tight font-bold md:text-[30px]">{property.address}</h1>
          <p className="text-ink-2">
            {property.city}, {property.state} {property.zip}
            {user.role === "manager" && ` · ${view.agentName}'s deal`}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <StageBadge stage={deal.stage} />
            <DealTags status={status} onHold={deal.onHold} snoozed={status.snoozedAlerts.length > 0} />
            {view.value.amount > 0 && (
              <span className="font-semibold">
                {moneyExact(view.value.amount)} <span className="font-normal text-ink-2">{valueWord}</span>
              </span>
            )}
          </div>
          {deal.stage === "dead" && <p className="text-ink-2">Died: {deal.deadReason}</p>}
          {deal.onHold && <p className="text-ink-2">On hold until {formatDate(deal.holdResume!)}: {deal.holdReason}</p>}
          {deal.reopenedFromDealId && <p className="text-ink-2">Reopened from deal {deal.reopenedFromDealId}.</p>}
        </div>
        <DealButtons deal={toLite(view)} />
      </header>

      {/* Phone: next step, From Priya, side panels, history. Computer: two columns. */}
      <div className="flex flex-col gap-4 md:grid md:grid-cols-[minmax(0,1fr)_340px] md:grid-rows-[auto_auto_1fr] md:items-start">
        <div className="md:col-start-1 md:row-start-1">
          <NextStepBox view={view} today={today} />
        </div>
        {deal.flagAt && (
          <div className="md:col-start-1 md:row-start-2">
            <PriyaBox view={view} isAgent={isAssignedAgent} now={now} />
          </div>
        )}
        <div className="space-y-4 md:col-start-2 md:row-span-3 md:row-start-1">
          <SellerPanel view={view} canEdit={canEdit} />
          <NumbersPanel view={view} canEdit={canEdit} />
          <ProgressPanel steps={steps} endState={deal.stage === "closed" || deal.stage === "dead" ? deal.stage : null} />
          <PropertyPanel view={view} />
        </div>
        <div className="md:col-start-1 md:row-start-3">
          <History dealId={deal.id} items={history} />
        </div>
      </div>
    </PageFrame>
  );
}
