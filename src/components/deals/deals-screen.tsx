// My Deals (agent) and Team Deals (manager) share this screen (SPEC 9.5).
import { cookies } from "next/headers";
import { PageFrame, PageHeader } from "@/components/layout/page";
import { NewDealButton } from "@/components/new-deal/new-deal-button";
import type { Agent } from "@/lib/db/schema";
import { getFieldAgents, leadSources, loadDealViews } from "@/lib/db/queries";
import { getNow } from "@/lib/now";
import { moneyShort, plural } from "@/lib/rules/format";
import { todayET } from "@/lib/rules/time";
import { applyFilters, boardStages, filtersToQuery, parseFilters, sortDeals, type ViewMode } from "@/lib/screens/deal-filters";
import { Board, type BoardColumn } from "./board";
import { DealCard } from "./deal-card";
import { DealTable, OPTIONAL_COLUMNS, type OptionalColumn } from "./deal-table";
import { FilterBar } from "./filter-bar";
import { ColumnsMenu, RememberListUrl, VIEW_COOKIE, ViewToggle } from "./view-controls";

type Params = Record<string, string | string[] | undefined>;

const STATUS_WORD = { open: "open", closed: "closed", dead: "dead", all: "" } as const;

export async function DealsScreen({ user, params, basePath }: { user: Agent; params: Params; basePath: string }) {
  const team = user.role === "manager";
  const now = await getNow();
  const today = todayET(now);
  const filters = parseFilters(params);
  const store = await cookies();
  const viewParam = typeof params.view === "string" ? params.view : store.get(VIEW_COOKIE)?.value;
  const view: ViewMode = viewParam === "list" ? "list" : "board";
  const cols = typeof params.cols === "string" ? params.cols : "";
  const columns = cols.split(",").filter((c): c is OptionalColumn => c in OPTIONAL_COLUMNS);
  const highlightId = typeof params.new === "string" ? params.new : null;

  const [all, fieldAgents, sources] = await Promise.all([loadDealViews(user, now), getFieldAgents(), leadSources()]);
  const shown = sortDeals(applyFilters(all, filters), filters.sort);
  const total = shown.reduce((sum, v) => sum + v.value.amount, 0);
  const word = STATUS_WORD[filters.status];
  const subtitle = `${plural(shown.length, word ? `${word} deal` : "deal")} · ${moneyShort(total)}${team ? ` · ${plural(fieldAgents.length, "agent")}` : ""}`;

  const href = (extra: { view?: ViewMode; cols?: string; sort?: typeof filters.sort }) =>
    basePath + filtersToQuery({ ...filters, view, cols, ...extra });

  const boardColumns: BoardColumn[] = boardStages(filters).map((stage) => {
    const inStage = shown.filter((v) => v.deal.stage === stage);
    return {
      stage,
      count: inStage.length,
      valueText: moneyShort(inStage.reduce((sum, v) => sum + v.value.amount, 0)),
      cards: inStage.map((v) => (
        <DealCard key={v.deal.id} view={v} today={today} showAgent={team} highlight={v.deal.id === highlightId} />
      )),
    };
  });

  const agentOptions = fieldAgents.map((a) => ({ id: a.id, name: a.label ?? a.name }));
  const cities = [...new Set(all.map((v) => v.property.city))].sort();
  const types = [...new Set(all.map((v) => v.property.propertyType))].sort();

  return (
    <PageFrame width="full">
      <RememberListUrl url={href({})} />
      <PageHeader
        title={team ? "Team Deals" : "My Deals"}
        subtitle={subtitle}
        actions={
          <>
            {view === "list" && <ColumnsMenu selected={columns} currentHref={href({})} />}
            <ViewToggle view={view} boardHref={href({ view: "board" })} listHref={href({ view: "list" })} />
          </>
        }
      />
      <FilterBar filters={filters} view={view} cols={cols} cities={cities} types={types} agents={team ? agentOptions : null} />
      {view === "board" ? (
        <Board columns={boardColumns} />
      ) : (
        <DealTable views={shown} today={today} showAgent={team} columns={columns} sort={filters.sort} sortHref={(sort) => href({ sort })} />
      )}
      <NewDealButton role={user.role} today={today} agents={agentOptions} leadSources={sources} basePath={basePath} />
    </PageFrame>
  );
}
