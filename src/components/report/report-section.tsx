"use client";
// One Day-End Report section (SPEC 9.9). Empty sections collapse to one line;
// long ones show 5 rows plus "Show all 14".
import Link from "next/link";
import { useState } from "react";
import { AgentInitial } from "@/components/deal/badges";
import type { ReportRow } from "@/lib/screens/report";

const PREVIEW = 5;

export function ReportSection({
  title,
  rows,
  extra,
  count,
}: {
  title: string;
  rows: (ReportRow & { status?: string })[];
  extra?: React.ReactNode;
  count?: number; // when the section shows something other than event rows
}) {
  const [all, setAll] = useState(false);
  if (!rows.length && !extra) {
    return (
      <p className="mb-3 rounded-xl border border-line bg-white px-4 py-3">
        <span className="font-semibold">{title}</span> <span className="text-ink-2">· none</span>
      </p>
    );
  }
  const shown = all ? rows : rows.slice(0, PREVIEW);
  return (
    <section className="mb-3 rounded-xl border border-line bg-white px-4 py-3">
      <h3 className="mb-2 font-semibold">
        {title} <span className="font-normal text-ink-2">· {count ?? rows.length}</span>
      </h3>
      {extra}
      <ul className="divide-y divide-line">
        {shown.map((r) => (
          <li key={r.id} className="flex gap-3 py-2">
            <span className="w-16 shrink-0 text-sm text-ink-2 tabular-nums">{r.time}</span>
            <AgentInitial name={r.actorName} manager={r.actorIsManager} />
            <div className="min-w-0 flex-1">
              <p>
                <Link href={`/deals/${r.dealId}`} className="font-semibold underline-offset-2 hover:underline">
                  {r.address}
                </Link>{" "}
                · {r.title}
                {r.afterHours && (
                  <span className="ml-2 rounded border border-line bg-secondary px-1.5 text-xs text-ink-2">after hours</span>
                )}
              </p>
              {r.detail && <p className="text-sm text-ink-2 [overflow-wrap:anywhere]">{r.detail}</p>}
            </div>
            {r.status && <span className="shrink-0 text-sm font-semibold">{r.status}</span>}
          </li>
        ))}
      </ul>
      {rows.length > PREVIEW && (
        <button type="button" className="mt-1 min-h-10 text-sm font-semibold underline" onClick={() => setAll((a) => !a)}>
          {all ? "Show less" : `Show all ${rows.length}`}
        </button>
      )}
    </section>
  );
}
