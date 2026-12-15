"use client";
// The board (SPEC 9.5): one 252px column per stage, scrolling sideways on a computer.
// On a phone: a row of stage chips with counts; tap one to show that stage's cards.
import { useState } from "react";
import { STAGE_COLORS } from "@/components/deal/badges";
import { STAGE_LABELS, type Stage } from "@/lib/rules/stages";
import { cn } from "@/lib/utils";

export type BoardColumn = {
  stage: Stage;
  count: number;
  valueText: string;
  cards: React.ReactNode[];
};

function ColumnHeader({ column }: { column: BoardColumn }) {
  return (
    <div className="mb-2 flex items-center gap-2 px-1 text-sm">
      <span className="size-3 shrink-0 rounded-sm" style={{ backgroundColor: STAGE_COLORS[column.stage].bg, outline: `1px solid ${STAGE_COLORS[column.stage].text}33` }} />
      <span className="font-semibold text-ink">{STAGE_LABELS[column.stage]}</span>
      <span className="text-ink-2">
        · {column.count} · {column.valueText}
      </span>
    </div>
  );
}

function Cards({ column }: { column: BoardColumn }) {
  if (!column.cards.length) {
    return <p className="rounded-xl border border-dashed border-line px-3 py-4 text-center text-sm text-ink-2">No deals</p>;
  }
  return <div className="space-y-2">{column.cards}</div>;
}

export function Board({ columns }: { columns: BoardColumn[] }) {
  const firstWithCards = columns.find((c) => c.count > 0)?.stage ?? columns[0]?.stage;
  const [phoneStage, setPhoneStage] = useState<Stage | undefined>(firstWithCards);
  const phoneColumn = columns.find((c) => c.stage === phoneStage) ?? columns[0];

  return (
    <>
      {/* Computer */}
      <div className="hidden gap-3 overflow-x-auto pb-4 md:flex">
        {columns.map((column) => (
          <section key={column.stage} className="w-[252px] shrink-0" aria-label={STAGE_LABELS[column.stage]}>
            <ColumnHeader column={column} />
            <Cards column={column} />
          </section>
        ))}
      </div>

      {/* Phone */}
      <div className="md:hidden">
        <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist" aria-label="Stages">
          {columns.map((column) => (
            <button
              key={column.stage}
              type="button"
              role="tab"
              aria-selected={column.stage === phoneColumn?.stage}
              onClick={() => setPhoneStage(column.stage)}
              className={cn(
                "flex h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm whitespace-nowrap",
                column.stage === phoneColumn?.stage ? "border-mustard bg-mustard-tint font-semibold" : "border-line bg-white",
              )}
            >
              {STAGE_LABELS[column.stage]} <span className="text-ink-2">{column.count}</span>
            </button>
          ))}
        </div>
        {phoneColumn && (
          <>
            <ColumnHeader column={phoneColumn} />
            <Cards column={phoneColumn} />
          </>
        )}
      </div>
    </>
  );
}
