// Filters and sorting for My Deals and Team Deals (SPEC 9.5). Pure.
// Filters live in the URL query so both views share them and they survive Back.
import type { DealView } from "@/lib/deal-view";
import { ALERT_ORDER, type AlertType } from "@/lib/rules/alerts";
import { compareMostUrgent } from "@/lib/rules/priority";
import { ALL_STAGES, OPEN_STAGES, isOpen, stageIndex, type Stage } from "@/lib/rules/stages";

export type StatusFilter = "open" | "closed" | "dead" | "all";
export type SortKey = "urgent" | "value" | "stage_time" | "newest" | "address" | "seller" | "stage" | "due";
export type ViewMode = "board" | "list";

export type DealFilters = {
  q: string;
  status: StatusFilter;
  alerts: AlertType[];
  sort: SortKey;
  stage: Stage | null;
  city: string | null;
  type: string | null;
  min: number | null;
  max: number | null;
  agent: string | null;
};

export const SORT_LABELS: Record<SortKey, string> = {
  urgent: "Most urgent",
  value: "Highest value",
  stage_time: "Longest in stage",
  newest: "Newest",
  address: "Address",
  seller: "Seller",
  stage: "Stage",
  due: "Next step due",
};

/** The four sorts the Sort menu offers. The rest come from clicking list headers. */
export const MAIN_SORTS: SortKey[] = ["urgent", "value", "stage_time", "newest"];

type Params = Record<string, string | string[] | undefined>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const num = (v: string) => (v && Number.isFinite(Number(v)) ? Number(v) : null);

export function parseFilters(params: Params): DealFilters {
  const status = one(params.status) as StatusFilter;
  const sort = one(params.sort) as SortKey;
  const stage = one(params.stage) as Stage;
  return {
    q: one(params.q).trim(),
    status: ["open", "closed", "dead", "all"].includes(status) ? status : "open",
    alerts: one(params.alerts)
      .split(",")
      .filter((a): a is AlertType => ALERT_ORDER.includes(a as AlertType)),
    sort: sort in SORT_LABELS ? sort : "urgent",
    stage: ALL_STAGES.includes(stage) ? stage : null,
    city: one(params.city) || null,
    type: one(params.type) || null,
    min: num(one(params.min)),
    max: num(one(params.max)),
    agent: one(params.agent) || null,
  };
}

function matchesStatus(stage: Stage, status: StatusFilter): boolean {
  if (status === "all") return true;
  if (status === "open") return isOpen(stage);
  return stage === status;
}

export function applyFilters(views: DealView[], f: DealFilters): DealView[] {
  const q = f.q.toLowerCase();
  return views.filter((v) => {
    if (!matchesStatus(v.deal.stage, f.status) && v.deal.stage !== f.stage) return false;
    if (q && !`${v.property.address} ${v.deal.sellerName}`.toLowerCase().includes(q)) return false;
    if (f.alerts.length && !f.alerts.some((a) => v.status.alerts.includes(a))) return false;
    if (f.stage && v.deal.stage !== f.stage) return false;
    if (f.city && v.property.city !== f.city) return false;
    if (f.type && v.property.propertyType !== f.type) return false;
    if (f.min !== null && v.value.amount < f.min) return false;
    if (f.max !== null && v.value.amount > f.max) return false;
    if (f.agent && v.deal.agentId !== f.agent) return false;
    return true;
  });
}

const byText = (a: string, b: string) => a.localeCompare(b);

export function sortDeals(views: DealView[], sort: SortKey): DealView[] {
  const list = [...views];
  const rank = (v: DealView) => ({ status: v.status, value: v.value.amount });
  switch (sort) {
    case "urgent":
      return list.sort((a, b) => compareMostUrgent(rank(a), rank(b)));
    case "value":
      return list.sort((a, b) => b.value.amount - a.value.amount);
    case "stage_time":
      return list.sort((a, b) => b.daysInStage - a.daysInStage || b.value.amount - a.value.amount);
    case "newest":
      return list.sort((a, b) => b.deal.createdAt.getTime() - a.deal.createdAt.getTime());
    case "address":
      return list.sort((a, b) => byText(a.property.address, b.property.address));
    case "seller":
      return list.sort((a, b) => byText(a.deal.sellerName, b.deal.sellerName));
    case "stage":
      return list.sort((a, b) => stageOrder(a.deal.stage) - stageOrder(b.deal.stage) || b.value.amount - a.value.amount);
    case "due":
      return list.sort((a, b) => byText(a.deal.nextStepDue ?? "9999", b.deal.nextStepDue ?? "9999"));
  }
}

function stageOrder(stage: Stage): number {
  return isOpen(stage) ? stageIndex(stage) : stage === "closed" ? 7 : 8;
}

/** Board columns: the 7 open stages, plus Closed and Dead when Status includes them. */
export function boardStages(f: DealFilters): Stage[] {
  if (f.stage) return [f.stage]; // filtered to one stage: show just that column
  const stages = [...OPEN_STAGES];
  if (f.status === "closed" || f.status === "all") stages.push("closed");
  if (f.status === "dead" || f.status === "all") stages.push("dead");
  if (f.status === "closed" || f.status === "dead") return stages.filter((s) => !isOpen(s));
  return stages;
}

/** Turn filters back into a query string, leaving out defaults. */
export function filtersToQuery(f: Partial<DealFilters> & { view?: ViewMode; cols?: string }): string {
  const params = new URLSearchParams();
  if (f.q) params.set("q", f.q);
  if (f.status && f.status !== "open") params.set("status", f.status);
  if (f.alerts?.length) params.set("alerts", f.alerts.join(","));
  if (f.sort && f.sort !== "urgent") params.set("sort", f.sort);
  if (f.stage) params.set("stage", f.stage);
  if (f.city) params.set("city", f.city);
  if (f.type) params.set("type", f.type);
  if (f.min !== null && f.min !== undefined) params.set("min", String(f.min));
  if (f.max !== null && f.max !== undefined) params.set("max", String(f.max));
  if (f.agent) params.set("agent", f.agent);
  if (f.view) params.set("view", f.view);
  if (f.cols) params.set("cols", f.cols);
  const text = params.toString();
  return text ? `?${text}` : "";
}
