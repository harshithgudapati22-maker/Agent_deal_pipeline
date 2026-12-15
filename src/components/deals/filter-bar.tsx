"use client";
// Filter bar for My Deals and Team Deals (SPEC 9.5). Every filter lives in the URL query.
import { ChevronDown, Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { NativeSelect } from "@/components/deal/actions/form-bits";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ALERT_LABELS, ALERT_ORDER, type AlertType } from "@/lib/rules/alerts";
import { moneyShort } from "@/lib/rules/format";
import { OPEN_STAGES, STAGE_LABELS, type Stage } from "@/lib/rules/stages";
import { filtersToQuery, MAIN_SORTS, SORT_LABELS, type DealFilters, type SortKey, type StatusFilter } from "@/lib/screens/deal-filters";

type Props = {
  filters: DealFilters;
  view: "board" | "list";
  cols: string;
  cities: string[];
  types: string[];
  agents: { id: string; name: string }[] | null; // Team Deals only
};

export function FilterBar({ filters, view, cols, cities, types, agents }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [q, setQ] = useState(filters.q);
  const [more, setMore] = useState(Boolean(filters.stage || filters.city || filters.type || filters.min || filters.max));

  function go(change: Partial<DealFilters>) {
    router.replace(pathname + filtersToQuery({ ...filters, ...change, view, cols }), { scroll: false });
  }

  // Search as you type, after a short pause.
  useEffect(() => {
    if (q === filters.q) return;
    const timer = setTimeout(() => go({ q }), 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  function toggleAlert(alert: AlertType) {
    const has = filters.alerts.includes(alert);
    go({ alerts: has ? filters.alerts.filter((a) => a !== alert) : [...filters.alerts, alert] });
  }

  const chips = activeChips(filters, agents);

  return (
    <div className="mb-5 space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <label className="relative w-full sm:w-64">
          <span className="sr-only">Search address or seller</span>
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-2" aria-hidden />
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search address or seller" className="h-10 bg-white pl-9" />
        </label>
        <NativeSelect aria-label="Status" className="w-auto" value={filters.status} onChange={(e) => go({ status: e.target.value as StatusFilter })}>
          <option value="open">Open</option>
          <option value="closed">Closed</option>
          <option value="dead">Dead</option>
          <option value="all">All</option>
        </NativeSelect>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" className="h-10 border-input bg-white">
              Alerts{filters.alerts.length ? ` (${filters.alerts.length})` : ""} <ChevronDown className="size-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent className="w-56">
            {ALERT_ORDER.map((a) => (
              <DropdownMenuCheckboxItem key={a} checked={filters.alerts.includes(a)} onSelect={(e) => e.preventDefault()} onCheckedChange={() => toggleAlert(a)}>
                {ALERT_LABELS[a]}
              </DropdownMenuCheckboxItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
        <NativeSelect aria-label="Sort" className="w-auto" value={filters.sort} onChange={(e) => go({ sort: e.target.value as SortKey })}>
          {(MAIN_SORTS.includes(filters.sort) ? MAIN_SORTS : [...MAIN_SORTS, filters.sort]).map((s) => (
            <option key={s} value={s}>
              Sort: {SORT_LABELS[s]}
            </option>
          ))}
        </NativeSelect>
        {agents && (
          <NativeSelect aria-label="Agent" className="w-auto" value={filters.agent ?? ""} onChange={(e) => go({ agent: e.target.value || null })}>
            <option value="">All agents</option>
            {agents.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name}
              </option>
            ))}
          </NativeSelect>
        )}
        <Button variant="ghost" className="h-10" onClick={() => setMore((m) => !m)} aria-expanded={more}>
          <SlidersHorizontal className="size-4" /> More filters
        </Button>
      </div>

      {more && <MoreFilters filters={filters} cities={cities} types={types} go={go} />}

      {chips.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          {chips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => go(chip.clear)}
              className="flex h-8 items-center gap-1 rounded-full border border-mustard-line bg-mustard-tint px-3 text-sm text-mustard-ink"
              aria-label={`Remove filter ${chip.label}`}
            >
              {chip.label} <X className="size-3.5" />
            </button>
          ))}
          <button
            type="button"
            className="text-sm font-semibold text-ink underline underline-offset-2"
            onClick={() => {
              setQ("");
              router.replace(pathname + filtersToQuery({ view, cols, sort: filters.sort }), { scroll: false });
            }}
          >
            Clear all
          </button>
        </div>
      )}
    </div>
  );
}

function MoreFilters({ filters, cities, types, go }: { filters: DealFilters; cities: string[]; types: string[]; go: (c: Partial<DealFilters>) => void }) {
  const toNumber = (v: string) => (v.trim() === "" ? null : Number(v.replace(/[$,]/g, "")) || null);
  return (
    <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line bg-white p-3">
      <NativeSelect aria-label="Stage" className="w-auto" value={filters.stage ?? ""} onChange={(e) => go({ stage: (e.target.value || null) as Stage | null })}>
        <option value="">Any stage</option>
        {[...OPEN_STAGES, "closed" as Stage, "dead" as Stage].map((s) => (
          <option key={s} value={s}>
            {STAGE_LABELS[s]}
          </option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label="City" className="w-auto" value={filters.city ?? ""} onChange={(e) => go({ city: e.target.value || null })}>
        <option value="">Any city</option>
        {cities.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </NativeSelect>
      <NativeSelect aria-label="Property type" className="w-auto" value={filters.type ?? ""} onChange={(e) => go({ type: e.target.value || null })}>
        <option value="">Any property type</option>
        {types.map((t) => (
          <option key={t}>{t}</option>
        ))}
      </NativeSelect>
      <Input aria-label="Minimum value" placeholder="Min $" inputMode="numeric" defaultValue={filters.min ?? ""} className="h-10 w-28 bg-white" onBlur={(e) => go({ min: toNumber(e.target.value) })} />
      <Input aria-label="Maximum value" placeholder="Max $" inputMode="numeric" defaultValue={filters.max ?? ""} className="h-10 w-28 bg-white" onBlur={(e) => go({ max: toNumber(e.target.value) })} />
    </div>
  );
}

/** Active filters as removable chips. */
function activeChips(f: DealFilters, agents: Props["agents"]): { label: string; clear: Partial<DealFilters> }[] {
  const chips: { label: string; clear: Partial<DealFilters> }[] = [];
  if (f.q) chips.push({ label: `“${f.q}”`, clear: { q: "" } });
  if (f.status !== "open") chips.push({ label: `Status: ${f.status}`, clear: { status: "open" } });
  for (const a of f.alerts) chips.push({ label: ALERT_LABELS[a], clear: { alerts: f.alerts.filter((x) => x !== a) } });
  if (f.agent) chips.push({ label: `Agent: ${agents?.find((a) => a.id === f.agent)?.name ?? f.agent}`, clear: { agent: null } });
  if (f.stage) chips.push({ label: `Stage: ${STAGE_LABELS[f.stage]}`, clear: { stage: null } });
  if (f.city) chips.push({ label: f.city, clear: { city: null } });
  if (f.type) chips.push({ label: f.type, clear: { type: null } });
  if (f.min !== null) chips.push({ label: `Min ${moneyShort(f.min)}`, clear: { min: null } });
  if (f.max !== null) chips.push({ label: `Max ${moneyShort(f.max)}`, clear: { max: null } });
  return chips;
}
