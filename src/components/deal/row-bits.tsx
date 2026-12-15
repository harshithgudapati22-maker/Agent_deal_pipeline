"use client";
// A clickable row that opens the Deal page, and the small action buttons rows carry.
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { acknowledgeFlag, unsnooze } from "@/lib/actions/deals";
import type { DealLite } from "@/lib/deal-view";
import { cn } from "@/lib/utils";
import { useDealActions } from "./actions/provider";

/** The whole row opens the deal; buttons inside it stop the click. */
export function RowLink({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  return (
    <div
      role="link"
      tabIndex={0}
      className={cn("cursor-pointer focus-visible:outline-2 focus-visible:outline-mustard", className)}
      onClick={() => router.push(href)}
      onKeyDown={(e) => {
        if (e.key === "Enter" && e.target === e.currentTarget) router.push(href);
      }}
    >
      {children}
    </div>
  );
}

export type RowButton =
  | "done"
  | "reschedule"
  | "snooze"
  | "acknowledge"
  | "open"
  | "note"
  | "next_step"
  | "close_date"
  | "close"
  | "unsnooze";

const LABELS: Record<RowButton, string> = {
  done: "Done",
  reschedule: "Reschedule",
  snooze: "Snooze",
  acknowledge: "Acknowledge",
  open: "Open",
  note: "Add note",
  next_step: "Set next step",
  close_date: "Update closing date",
  close: "Mark closed",
  unsnooze: "Unsnooze",
};

export function RowButtons({ deal, buttons, className }: { deal: DealLite; buttons: RowButton[]; className?: string }) {
  const { open, run, pending } = useDealActions();
  const router = useRouter();

  function press(button: RowButton) {
    if (button === "acknowledge") return run(() => acknowledgeFlag(deal.id));
    if (button === "unsnooze") return run(() => unsnooze(deal.id));
    if (button === "open") return router.push(`/deals/${deal.id}`);
    open(button, deal);
  }

  return (
    <div className={cn("flex flex-wrap gap-2", className)} onClick={(e) => e.stopPropagation()}>
      {buttons.map((b) => (
        <Button
          key={b}
          type="button"
          variant="outline"
          disabled={pending && (b === "acknowledge" || b === "unsnooze")}
          className="h-10 border-line-strong bg-white md:h-8"
          onClick={() => press(b)}
        >
          {LABELS[b]}
        </Button>
      ))}
    </div>
  );
}

/** "Write note" for the end-of-day note rows. */
export function EodButton({ workDate, label = "Write note" }: { workDate: string; label?: string }) {
  const { openEod } = useDealActions();
  return (
    <Button type="button" variant="outline" className="h-10 border-line-strong bg-white md:h-8" onClick={() => openEod(workDate)}>
      {label}
    </Button>
  );
}
