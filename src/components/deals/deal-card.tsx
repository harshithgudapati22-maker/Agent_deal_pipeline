// A board card (SPEC 9.5): five lines, colored by the worst alert, with a text tag too.
import { AgentInitial, AlertTag, cardClasses, InfoTag } from "@/components/deal/badges";
import { DealMenu } from "@/components/deal/deal-menu";
import { RowLink } from "@/components/deal/row-bits";
import { toLite, type DealView } from "@/lib/deal-view";
import { dueText, moneyShort, plural } from "@/lib/rules/format";
import { cn } from "@/lib/utils";

/** "Follow up · due today", "Respond to counter · 1 day overdue", or "No next step". */
export function nextStepLine(view: DealView, today: string): string {
  const { nextStepText, nextStepDue } = view.deal;
  if (!nextStepText) return "No next step";
  return nextStepDue ? `${nextStepText} · ${dueText(nextStepDue, today)}` : nextStepText;
}

export function DealCard({
  view,
  today,
  showAgent,
  highlight,
}: {
  view: DealView;
  today: string;
  showAgent?: boolean;
  highlight?: boolean;
}) {
  const { deal, property, status } = view;
  const overdue = status.alerts.includes("overdue");
  return (
    <RowLink
      href={`/deals/${deal.id}`}
      className={cn(
        "group relative block rounded-xl border p-3 text-sm transition-shadow hover:shadow-sm",
        cardClasses(status),
        deal.stage === "dead" && "opacity-60",
        highlight && "animate-pulse ring-2 ring-mustard",
      )}
    >
      <div className="flex flex-wrap items-center gap-1 pr-7">
        <span className="min-w-0 truncate font-semibold text-ink">{property.address}</span>
        {status.worst && <AlertTag type={status.worst} />}
        {deal.onHold && <InfoTag icon="hold">On hold</InfoTag>}
      </div>
      <p className="mt-1 truncate text-ink-2">
        {property.city} · {deal.sellerName}
      </p>
      <p className="mt-0.5 text-ink">
        <span className="font-semibold">{moneyShort(view.value.amount)}</span>
        {view.value.kind === "asking" && <span className="text-ink-2"> asking</span>}
        <span className="text-ink-2"> · {plural(view.daysInStage, "day")} in stage</span>
      </p>
      <p className={cn("mt-0.5 line-clamp-2", overdue ? "font-semibold text-alert-red-ink" : "text-ink-2")}>
        {nextStepLine(view, today)}
      </p>
      <DealMenu
        deal={toLite(view)}
        className="absolute top-1.5 right-1.5 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100 md:data-[state=open]:opacity-100"
      />
      {showAgent && <AgentInitial name={view.agentName} className="absolute right-2 bottom-2" />}
    </RowLink>
  );
}
