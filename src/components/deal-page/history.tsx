"use client";
// Deal history (SPEC 9.6): a note box on top, filter chips, then events newest first.
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { AgentInitial } from "@/components/deal/badges";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { addNote } from "@/lib/actions/deals";
import { cn } from "@/lib/utils";

export type HistoryItem = {
  id: number;
  type: string;
  actorName: string;
  actorIsManager: boolean;
  title: string;
  detail: string | null;
  timeText: string; // "Today, 10:15 AM" / "Dec 11, 7:40 PM · after hours"
};

const FILTERS = {
  all: { label: "All", types: null },
  notes: { label: "Notes", types: ["note"] },
  stages: { label: "Stage changes", types: ["stage_change", "created"] },
} as const;
type FilterKey = keyof typeof FILTERS;

function NoteBox({ dealId }: { dealId: string }) {
  const [body, setBody] = useState("");
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const result = await addNote(dealId, { body });
      if (result.ok) {
        setBody("");
        toast.success(result.message);
      } else toast.error(result.error);
    });
  return (
    <div className="space-y-2">
      <Textarea value={body} onChange={(e) => setBody(e.target.value)} rows={2} maxLength={2000} placeholder="Add a note…" aria-label="New note" className="bg-white" />
      <div className="flex justify-end">
        <Button variant="outline" className="h-10 border-line-strong md:h-8" disabled={pending || !body.trim()} onClick={save}>
          {pending ? "Saving…" : "Add note"}
        </Button>
      </div>
    </div>
  );
}

export function History({ dealId, items }: { dealId: string; items: HistoryItem[] }) {
  const [filter, setFilter] = useState<FilterKey>("all");
  const types = FILTERS[filter].types as readonly string[] | null;
  const shown = types ? items.filter((i) => types.includes(i.type)) : items;

  return (
    <section className="rounded-xl border border-line bg-white p-4">
      <h2 className="mb-3 text-[17px] font-semibold">History</h2>
      <NoteBox dealId={dealId} />
      <div className="mt-4 mb-3 flex gap-2" role="group" aria-label="Filter history">
        {(Object.keys(FILTERS) as FilterKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={filter === key}
            onClick={() => setFilter(key)}
            className={cn(
              "h-9 rounded-full border px-3 text-sm",
              filter === key ? "border-mustard bg-mustard-tint font-semibold text-mustard-ink" : "border-line bg-white",
            )}
          >
            {FILTERS[key].label}
          </button>
        ))}
      </div>
      {shown.length === 0 ? (
        <p className="py-4 text-ink-2">Nothing here yet.</p>
      ) : (
        <ol className="space-y-4">
          {shown.map((item) => (
            <li key={item.id} className="flex gap-3">
              <AgentInitial name={item.actorName} manager={item.actorIsManager} className="mt-0.5 size-7" />
              <div className="min-w-0">
                <p className="text-ink">
                  <span className="font-semibold">{item.actorName}</span> · {item.title}
                </p>
                {item.detail && <p className="text-ink-2 [overflow-wrap:anywhere]">{item.type === "note" ? `“${item.detail}”` : item.detail}</p>}
                <p className={cn("text-sm text-ink-2", item.timeText.includes("after hours") && "italic")}>{item.timeText}</p>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
