// The list view (SPEC 9.5): a table with a sticky header and the same row colors as the cards.
// Click a header to sort; click a row to open the deal. On a phone each row is a small card.
import Link from "next/link";
import { AgentInitial, cardClasses, DealTags, StageBadge } from "@/components/deal/badges";
import { DealMenu } from "@/components/deal/deal-menu";
import { RowLink } from "@/components/deal/row-bits";
import { toLite, type DealView } from "@/lib/deal-view";
import { moneyShort, plural } from "@/lib/rules/format";
import type { SortKey } from "@/lib/screens/deal-filters";
import { cn } from "@/lib/utils";
import { nextStepLine } from "./deal-card";

export const OPTIONAL_COLUMNS = {
  type: "Property type",
  beds: "Beds/Baths",
  sqft: "Sqft",
  year: "Year built",
  arv: "ARV (est.)",
  repair: "Repair (est.)",
  rent: "Rent per month (est.)",
} as const;
export type OptionalColumn = keyof typeof OPTIONAL_COLUMNS;

const money = (n: number | null) => (n === null ? "—" : moneyShort(n));

function optionalCell(view: DealView, column: OptionalColumn): string {
  const p = view.property;
  switch (column) {
    case "type":
      return p.propertyType;
    case "beds":
      return `${p.beds ?? "—"} / ${p.baths ?? "—"}`;
    case "sqft":
      return p.sqft ? p.sqft.toLocaleString("en-US") : "—";
    case "year":
      return p.yearBuilt ? String(p.yearBuilt) : "—";
    case "arv":
      return money(p.arvEstimate);
    case "repair":
      return money(p.repairEstimate);
    case "rent":
      return money(p.rentEstimateMonthly);
  }
}

type Props = {
  views: DealView[];
  today: string;
  showAgent: boolean;
  columns: OptionalColumn[];
  sort: SortKey;
  sortHref: (sort: SortKey) => string;
};

function Header({ label, sortKey, props }: { label: string; sortKey?: SortKey; props: Props }) {
  const cls = "sticky top-0 z-10 bg-[#F3EFE6] px-3 py-2 text-left text-xs font-semibold tracking-wide text-ink-2 uppercase";
  if (!sortKey) return <th className={cls}>{label}</th>;
  const active = props.sort === sortKey;
  return (
    <th className={cls} aria-sort={active ? "descending" : undefined}>
      <Link href={props.sortHref(sortKey)} className={cn("hover:text-ink", active && "text-ink underline underline-offset-4")}>
        {label}
      </Link>
    </th>
  );
}

export function DealTable(props: Props) {
  const { views, today, showAgent, columns } = props;
  if (!views.length) return <p className="rounded-xl border border-dashed border-line bg-white/60 px-4 py-6 text-center text-ink-2">No deals match these filters.</p>;

  return (
    <>
      <div className="hidden max-h-[calc(100vh-15rem)] overflow-auto rounded-xl border border-line bg-white md:block">
        <table className="w-full border-collapse text-sm">
          <thead>
            <tr>
              <Header label="Stage" sortKey="stage" props={props} />
              <Header label="Address" sortKey="address" props={props} />
              <Header label="Seller" sortKey="seller" props={props} />
              {showAgent && <Header label="Agent" props={props} />}
              <Header label="Price" sortKey="value" props={props} />
              <Header label="Days in stage" sortKey="stage_time" props={props} />
              <Header label="Alerts" sortKey="urgent" props={props} />
              <Header label="Next step" sortKey="due" props={props} />
              {columns.map((c) => (
                <Header key={c} label={OPTIONAL_COLUMNS[c]} props={props} />
              ))}
              <th className="sticky top-0 z-10 w-10 bg-[#F3EFE6]" aria-label="Actions" />
            </tr>
          </thead>
          <tbody>
            {views.map((v) => (
              <tr key={v.deal.id} className={cn("border-t", cardClasses(v.status), v.deal.stage === "dead" && "opacity-60")}>
                <Cell view={v}><StageBadge stage={v.deal.stage} dots={false} /></Cell>
                <Cell view={v}>
                  <span className="font-semibold text-ink">{v.property.address}</span>
                  <span className="block text-ink-2">{v.property.city}</span>
                </Cell>
                <Cell view={v}>{v.deal.sellerName}</Cell>
                {showAgent && <Cell view={v}><span className="flex items-center gap-2"><AgentInitial name={v.agentName} />{v.agentName}</span></Cell>}
                <Cell view={v}>
                  <span className="font-semibold">{moneyShort(v.value.amount)}</span>
                  {v.value.kind === "asking" && <span className="text-ink-2"> asking</span>}
                </Cell>
                <Cell view={v}>{plural(v.daysInStage, "day")}</Cell>
                <Cell view={v}><DealTags status={v.status} onHold={v.deal.onHold} /></Cell>
                <Cell view={v}>{nextStepLine(v, today)}</Cell>
                {columns.map((c) => (
                  <Cell key={c} view={v}>{optionalCell(v, c)}</Cell>
                ))}
                <td className="px-1"><DealMenu deal={toLite(v)} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-2 md:hidden">
        {views.map((v) => (
          <RowLink key={v.deal.id} href={`/deals/${v.deal.id}`} className={cn("relative rounded-xl border p-3", cardClasses(v.status), v.deal.stage === "dead" && "opacity-60")}>
            <div className="flex flex-wrap items-center gap-2 pr-10">
              <span className="font-semibold">{v.property.address}</span>
              <StageBadge stage={v.deal.stage} dots={false} />
            </div>
            <p className="text-ink-2">{v.property.city} · {v.deal.sellerName}{showAgent && ` · ${v.agentName}`}</p>
            <p>
              <span className="font-semibold">{moneyShort(v.value.amount)}</span> · {plural(v.daysInStage, "day")} in stage
            </p>
            <p className="text-ink-2">{nextStepLine(v, today)}</p>
            <div className="mt-1"><DealTags status={v.status} onHold={v.deal.onHold} /></div>
            <DealMenu deal={toLite(v)} className="absolute top-2 right-2" />
          </RowLink>
        ))}
      </div>
    </>
  );
}

/** A table cell that opens the deal when clicked. */
function Cell({ view, children }: { view: DealView; children: React.ReactNode }) {
  return (
    <td className="p-0 align-top">
      <Link href={`/deals/${view.deal.id}`} className="block px-3 py-2 text-ink" tabIndex={-1}>
        {children}
      </Link>
    </td>
  );
}
