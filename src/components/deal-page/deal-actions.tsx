"use client";
// Deal page buttons (SPEC 9.6): Move stage (the main button), Add note, Set next step, and ⋯.
// On a phone they sit fixed at the bottom of the screen. Closed and Dead deals keep only
// Add note; Dead deals also get Reopen as new lead.
import { ArrowLeft, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { useDealActions } from "@/components/deal/actions/provider";
import { BACK_KEY } from "@/components/deals/view-controls";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { acknowledgeFlag, takeOffHold, unsnooze } from "@/lib/actions/deals";
import { markDealViewed } from "@/lib/actions/eod";
import { reopenAsNewLead } from "@/lib/actions/stage";
import type { DealLite } from "@/lib/deal-view";
import { allowedMoves, isOpen } from "@/lib/rules/stages";

export function BackLink({ role }: { role: "agent" | "manager" }) {
  const fallback = role === "manager" ? "/team-deals" : "/deals";
  const [href, setHref] = useState(fallback);
  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(BACK_KEY);
      // Restoring the list URL (with its filters) saved by the deals screen.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (saved?.startsWith(fallback)) setHref(saved);
    } catch {
      // Storage blocked: go back to the plain list.
    }
  }, [fallback]);
  return (
    <Link href={href} className="mb-4 inline-flex min-h-10 items-center gap-1 text-ink-2 hover:text-ink">
      <ArrowLeft className="size-4" /> Back to {role === "manager" ? "Team Deals" : "My Deals"}
    </Link>
  );
}

/** The assigned agent opened the deal: clears it from "From Priya". */
export function MarkViewed({ dealId }: { dealId: string }) {
  useEffect(() => {
    void markDealViewed(dealId);
  }, [dealId]);
  return null;
}

function MoreMenu({ deal }: { deal: DealLite }) {
  const { open, run, role } = useDealActions();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="icon" className="size-10 border-line-strong bg-white" aria-label="More actions">
          <MoreHorizontal className="size-4" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        {deal.onHold ? (
          <DropdownMenuItem onSelect={() => run(() => takeOffHold(deal.id))}>Take off hold</DropdownMenuItem>
        ) : (
          <DropdownMenuItem onSelect={() => open("hold", deal)}>Put on hold</DropdownMenuItem>
        )}
        <DropdownMenuItem onSelect={() => open("dead", deal)}>Mark as dead</DropdownMenuItem>
        {deal.hasAlert && <DropdownMenuItem onSelect={() => open("snooze", deal)}>Snooze alert</DropdownMenuItem>}
        {deal.snoozed && <DropdownMenuItem onSelect={() => run(() => unsnooze(deal.id))}>Unsnooze</DropdownMenuItem>}
        {role === "manager" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => open("flag", deal)}>Flag as priority</DropdownMenuItem>
            <DropdownMenuItem onSelect={() => open("reassign", deal)}>Reassign…</DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ReopenButton({ dealId }: { dealId: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="outline"
      className="h-10 border-line-strong bg-white"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const result = await reopenAsNewLead(dealId);
          if (result.ok) {
            toast.success(result.message);
            router.push(`/deals/${result.dealId}`);
          } else {
            toast.error(result.error);
          }
        })
      }
    >
      Reopen as new lead
    </Button>
  );
}

function Buttons({ deal }: { deal: DealLite }) {
  const { open } = useDealActions();
  if (!isOpen(deal.stage)) {
    return (
      <>
        <Button className="h-10" onClick={() => open("note", deal)}>Add note</Button>
        {deal.stage === "dead" && <ReopenButton dealId={deal.id} />}
      </>
    );
  }
  const canMove = allowedMoves(deal.stage).some((s) => s !== "dead");
  return (
    <>
      {canMove && <Button className="h-10 flex-1 md:flex-none" onClick={() => open("move", deal)}>Move stage</Button>}
      <Button variant="outline" className="h-10 flex-1 border-line-strong bg-white md:flex-none" onClick={() => open("note", deal)}>Add note</Button>
      <Button variant="outline" className="h-10 flex-1 border-line-strong bg-white md:flex-none" onClick={() => open("next_step", deal)}>Set next step</Button>
      <MoreMenu deal={deal} />
    </>
  );
}

/** In the header on a computer; fixed above the tab bar on a phone. */
export function DealButtons({ deal }: { deal: DealLite }) {
  return (
    <>
      <div className="hidden flex-wrap items-center gap-2 md:flex">
        <Buttons deal={deal} />
      </div>
      <div className="fixed inset-x-0 bottom-16 z-30 flex gap-2 border-t border-line bg-page/95 px-3 py-2 backdrop-blur md:hidden">
        <Buttons deal={deal} />
      </div>
    </>
  );
}

export function NextStepButtons({ deal }: { deal: DealLite }) {
  const { open } = useDealActions();
  if (!deal.nextStepText) {
    return <Button variant="outline" className="h-10 border-line-strong bg-white md:h-8" onClick={() => open("next_step", deal)}>Set next step</Button>;
  }
  return (
    <div className="flex gap-2">
      <Button variant="outline" className="h-10 border-line-strong bg-white md:h-8" onClick={() => open("done", deal)}>Done</Button>
      <Button variant="outline" className="h-10 border-line-strong bg-white md:h-8" onClick={() => open("reschedule", deal)}>Reschedule</Button>
    </div>
  );
}

export function AcknowledgeButton({ dealId }: { dealId: string }) {
  const { run, pending } = useDealActions();
  return (
    <Button variant="outline" className="h-10 border-mustard-line bg-white md:h-8" disabled={pending} onClick={() => run(() => acknowledgeFlag(dealId))}>
      Acknowledge
    </Button>
  );
}
