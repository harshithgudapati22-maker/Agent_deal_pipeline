// Right column of the Deal page (SPEC 9.6): Seller, Deal numbers, Stage progress, Property details.
import { Check } from "lucide-react";
import type { DealView } from "@/lib/deal-view";
import { formatDate, formatShortDate, moneyExact, plural } from "@/lib/rules/format";
import { STAGE_LABELS } from "@/lib/rules/stages";
import type { ProgressStep } from "@/lib/screens/stage-progress";
import { cn } from "@/lib/utils";
import { InlineEdit } from "./inline-edit";

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-white p-4">
      <h2 className="mb-2 text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  );
}

const moneyText = (n: number | null) => (n === null ? "—" : moneyExact(n));
const raw = (v: number | string | null) => (v === null ? "" : String(v));

export function SellerPanel({ view, canEdit }: { view: DealView; canEdit: boolean }) {
  const { deal } = view;
  const common = { dealId: deal.id, canEdit };
  return (
    <Card title="Seller">
      <div className="divide-y divide-line">
        <InlineEdit {...common} field="seller_name" label="Name" kind="text" display={deal.sellerName} raw={deal.sellerName} />
        <InlineEdit {...common} field="seller_phone" label="Phone" kind="tel" display={deal.sellerPhone ?? "—"} raw={raw(deal.sellerPhone)} href={`tel:${deal.sellerPhone}`} />
        <InlineEdit {...common} field="seller_email" label="Email" kind="email" display={deal.sellerEmail ?? "—"} raw={raw(deal.sellerEmail)} href={`mailto:${deal.sellerEmail}`} />
        <div className="flex min-h-10 items-center justify-between py-1">
          <span className="text-ink-2">Lead source</span>
          <span className="font-semibold">{deal.leadSource ?? "—"}</span>
        </div>
      </div>
    </Card>
  );
}

export function NumbersPanel({ view, canEdit }: { view: DealView; canEdit: boolean }) {
  const { deal, property } = view;
  const common = { dealId: deal.id, canEdit };
  return (
    <Card title="Deal numbers">
      <div className="divide-y divide-line">
        <InlineEdit {...common} field="list_price" label="Asking price (if known)" kind="money" display={moneyText(property.listPrice)} raw={raw(property.listPrice)} />
        <InlineEdit {...common} field="offer_price" label="Offer price" kind="money" display={moneyText(deal.offerPrice)} raw={raw(deal.offerPrice)} />
        <InlineEdit {...common} field="contract_price" label="Contract price" kind="money" display={moneyText(deal.contractPrice)} raw={raw(deal.contractPrice)} />
        <InlineEdit {...common} field="expected_close_date" label="Expected closing" kind="date" display={deal.expectedCloseDate ? formatDate(deal.expectedCloseDate) : "—"} raw={raw(deal.expectedCloseDate)} />
        <InlineEdit {...common} field="arv_estimate" label="ARV" estimate kind="money" display={moneyText(property.arvEstimate)} raw={raw(property.arvEstimate)} />
        <InlineEdit {...common} field="repair_estimate" label="Repair cost" estimate kind="money" display={moneyText(property.repairEstimate)} raw={raw(property.repairEstimate)} />
        <InlineEdit {...common} field="rent_estimate_monthly" label="Rent per month" estimate kind="money" display={moneyText(property.rentEstimateMonthly)} raw={raw(property.rentEstimateMonthly)} />
      </div>
    </Card>
  );
}

export function ProgressPanel({ steps, endState }: { steps: ProgressStep[]; endState: "closed" | "dead" | null }) {
  return (
    <Card title="Stage progress">
      <ol className="space-y-1">
        {steps.map((step) => (
          <li
            key={step.stage}
            className={cn(
              "flex items-center gap-2 rounded-md px-2 py-1.5",
              step.state === "current" && "bg-mustard-tint font-semibold text-mustard-ink ring-1 ring-mustard-line",
              (step.state === "future" || step.state === "skipped") && "text-[#9a9286]",
            )}
          >
            <span className="flex size-5 shrink-0 items-center justify-center">
              {step.state === "done" ? <Check className="size-4 text-[#1E5B2A]" aria-label="done" /> : step.state === "current" ? "●" : "○"}
            </span>
            <span>{STAGE_LABELS[step.stage]}</span>
            {step.enteredOn && step.state !== "future" && (
              <span className={cn("ml-auto text-sm", step.state === "current" ? "text-mustard-ink" : "text-ink-2")}>
                {formatShortDate(step.enteredOn)} · {plural(step.days, "day")}
              </span>
            )}
          </li>
        ))}
        {endState && (
          <li className="flex items-center gap-2 rounded-md bg-secondary px-2 py-1.5 font-semibold">
            <span className="flex size-5 justify-center">{endState === "closed" ? "✓" : "✕"}</span>
            {endState === "closed" ? "Closed" : "Dead"}
          </li>
        )}
      </ol>
    </Card>
  );
}

export function PropertyPanel({ view }: { view: DealView }) {
  const p = view.property;
  const rows: [string, string][] = [
    ["Type", p.propertyType],
    ["Beds", p.beds === null ? "—" : String(p.beds)],
    ["Baths", p.baths === null ? "—" : String(p.baths)],
    ["Sqft", p.sqft === null ? "—" : p.sqft.toLocaleString("en-US")],
    ["Year built", p.yearBuilt === null ? "—" : String(p.yearBuilt)],
    ["Lot size", p.lotSqft === null ? "—" : `${p.lotSqft.toLocaleString("en-US")} sqft`],
  ];
  return (
    <details className="group rounded-xl border border-line bg-white p-4">
      <summary className="flex min-h-8 cursor-pointer list-none items-center text-[17px] font-semibold">
        <span className="mr-2 inline-block transition group-open:rotate-90">›</span> Property details
      </summary>
      <dl className="mt-2 divide-y divide-line">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between py-1.5">
            <dt className="text-ink-2">{label}</dt>
            <dd className="font-semibold">{value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
