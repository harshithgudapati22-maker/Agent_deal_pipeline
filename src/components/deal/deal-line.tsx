// A one-deal row used by the Brief, Queue, and Overview: address, city, stage badge,
// tags, and a detail line. The whole row opens the deal. Server-safe.
import type { DealView } from "@/lib/deal-view";
import { toLite } from "@/lib/deal-view";
import { cn } from "@/lib/utils";
import type { AlertType } from "@/lib/rules/alerts";
import { DealMenu } from "./deal-menu";
import { cardClasses, DealTags, StageBadge } from "./badges";
import { RowButtons, RowLink, type RowButton } from "./row-bits";

export function DealLine({
  view,
  detail,
  buttons = [],
  skipTag,
  colored = true,
  showMenu = true,
  right,
}: {
  view: DealView;
  detail?: React.ReactNode;
  buttons?: RowButton[];
  skipTag?: AlertType;
  colored?: boolean;
  showMenu?: boolean;
  right?: React.ReactNode;
}) {
  const { deal, property, status } = view;
  const lite = toLite(view);
  return (
    <RowLink
      href={`/deals/${deal.id}`}
      className={cn(
        "rounded-xl border px-4 py-3 transition-shadow hover:shadow-sm",
        colored ? cardClasses(status) : "border-line bg-white",
      )}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold text-ink">{property.address}</span>
            <span className="text-ink-2">{property.city}</span>
            <StageBadge stage={deal.stage} />
            <DealTags status={status} onHold={deal.onHold} skip={skipTag} />
          </div>
          {detail && <div className="text-[15px] text-ink">{detail}</div>}
        </div>
        {right}
        {showMenu && <DealMenu deal={lite} className="-mt-1 -mr-2 shrink-0" />}
      </div>
      {buttons.length > 0 && <RowButtons deal={lite} buttons={buttons} className="mt-3 md:mt-2" />}
    </RowLink>
  );
}
