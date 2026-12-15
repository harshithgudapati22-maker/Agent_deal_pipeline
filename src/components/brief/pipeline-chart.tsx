"use client";
// "My pipeline" chart (SPEC 9.3 item 7): one horizontal bar per open stage, split into
// healthy and needs attention. Clicking a bar opens My Deals filtered to that stage.
import { useRouter } from "next/navigation";
import { Bar, BarChart, LabelList, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { STAGE_LABELS, type Stage } from "@/lib/rules/stages";

type Row = { stage: Stage; healthy: number; attention: number };

const config = {
  healthy: { label: "Healthy", color: "#B9B2A5" },
  attention: { label: "Needs attention", color: "#C8554A" },
} satisfies ChartConfig;

function barLabel(row: Row): string {
  const total = row.healthy + row.attention;
  return row.attention ? `${total} · ${row.attention} need you` : String(total);
}

type LabelProps = { x?: number | string; y?: number | string; width?: number | string; height?: number | string; value?: unknown };

/**
 * The "4 · 2 need you" label sits at the end of the whole bar. Recharts gives each segment
 * its own label, so only the last non-empty segment draws it.
 */
function endLabel(props: unknown, data: (Row & { label: string })[], segment: "healthy" | "attention") {
  const { x = 0, y = 0, width = 0, height = 0, value } = props as LabelProps;
  const row = data.find((r) => r.stage === value);
  if (!row) return null;
  const drawsHere = segment === "attention" ? row.attention > 0 : row.attention === 0 && row.healthy > 0;
  if (!drawsHere) return null;
  return (
    <text x={Number(x) + Number(width) + 8} y={Number(y) + Number(height) / 2} dominantBaseline="middle" fontSize={12} fill="#2E2A24">
      {row.label}
    </text>
  );
}

export function PipelineChart({ rows }: { rows: Row[] }) {
  const router = useRouter();
  const data = rows.map((r) => ({ ...r, name: STAGE_LABELS[r.stage], label: barLabel(r) }));
  const open = (stage: Stage) => router.push(`/deals?stage=${stage}`);

  return (
    <div>
      <ChartContainer config={config} className="aspect-auto h-[280px] w-full">
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 110, top: 4, bottom: 4 }} barCategoryGap={8}>
          <XAxis type="number" hide allowDecimals={false} />
          <YAxis type="category" dataKey="name" width={110} tickLine={false} axisLine={false} tick={{ fill: "#2E2A24", fontSize: 13 }} />
          <ChartTooltip cursor={{ fill: "#F3EFE6" }} content={<ChartTooltipContent />} />
          <Bar dataKey="healthy" stackId="a" fill="var(--color-healthy)" className="cursor-pointer" onClick={(d) => open((d as unknown as Row).stage)}>
            <LabelList dataKey="stage" content={(p) => endLabel(p, data, "healthy")} />
          </Bar>
          <Bar dataKey="attention" stackId="a" fill="var(--color-attention)" radius={[0, 4, 4, 0]} className="cursor-pointer" onClick={(d) => open((d as unknown as Row).stage)}>
            <LabelList dataKey="stage" content={(p) => endLabel(p, data, "attention")} />
          </Bar>
        </BarChart>
      </ChartContainer>
      {/* The same numbers as links, so the chart is never the only way in. */}
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm">
        {data.map((r) => (
          <li key={r.stage}>
            <a href={`/deals?stage=${r.stage}`} className="text-ink-2 underline-offset-2 hover:text-ink hover:underline">
              {r.name}: {r.label}
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-2 flex gap-4 text-xs text-ink-2">
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-healthy-bar" />Healthy</span>
        <span className="flex items-center gap-1"><span className="size-2.5 rounded-sm bg-attention-bar" />Needs attention</span>
      </p>
    </div>
  );
}
