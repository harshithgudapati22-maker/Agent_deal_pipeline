"use client";
// Day-End Report controls (SPEC 9.9): agent dropdown, ‹ date › arrows, a calendar on the date,
// and a Today button. Everything lives in the URL.
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { NativeSelect } from "@/components/deal/actions/form-bits";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { formatDate } from "@/lib/rules/format";
import { addDaysET } from "@/lib/rules/time";

function toDate(dateET: string): Date {
  const [y, m, d] = dateET.split("-").map(Number);
  return new Date(y, m - 1, d); // a local calendar date for the date picker only
}

function fromDate(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function ReportControls({
  agents,
  agentId,
  date,
  today,
}: {
  agents: { id: string; name: string }[];
  agentId: string;
  date: string;
  today: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const go = (nextAgent: string, nextDate: string) =>
    router.push(`/report?agent=${nextAgent}${nextDate === today ? "" : `&date=${nextDate}`}`);

  return (
    <div className="mb-6 flex flex-wrap items-center gap-2">
      <NativeSelect aria-label="Agent" className="w-auto" value={agentId} onChange={(e) => go(e.target.value, date)}>
        {agents.map((a) => (
          <option key={a.id} value={a.id}>
            {a.name}
          </option>
        ))}
      </NativeSelect>
      <div className="flex items-center rounded-lg border border-input bg-white">
        <Button variant="ghost" size="icon" className="size-10" aria-label="Previous day" onClick={() => go(agentId, addDaysET(date, -1))}>
          <ChevronLeft className="size-4" />
        </Button>
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <button type="button" className="h-10 min-w-32 px-2 font-semibold hover:bg-secondary">
              {formatDate(date)}
            </button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={toDate(date)}
              defaultMonth={toDate(date)}
              disabled={{ after: toDate(today) }}
              onSelect={(d) => {
                if (!d) return;
                setOpen(false);
                go(agentId, fromDate(d));
              }}
            />
          </PopoverContent>
        </Popover>
        <Button
          variant="ghost"
          size="icon"
          className="size-10"
          aria-label="Next day"
          disabled={date >= today}
          onClick={() => go(agentId, addDaysET(date, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
      <Button variant="outline" className="h-10 border-line-strong bg-white" disabled={date === today} onClick={() => go(agentId, today)}>
        Today
      </Button>
    </div>
  );
}
