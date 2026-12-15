"use client";
// The ⋯ quick-actions menu on every card and row (SPEC 9.5).
import { MoreHorizontal } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { takeOffHold, unsnooze } from "@/lib/actions/deals";
import type { DealLite } from "@/lib/deal-view";
import { allowedMoves, isOpen } from "@/lib/rules/stages";
import { cn } from "@/lib/utils";
import { useDealActions } from "./actions/provider";

export function DealMenu({ deal, className }: { deal: DealLite; className?: string }) {
  const { open, run, role } = useDealActions();
  const router = useRouter();
  const openDeal = isOpen(deal.stage);
  const canMove = allowedMoves(deal.stage).some((s) => s !== "dead");

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Quick actions for ${deal.address}`}
          onClick={(e) => e.stopPropagation()}
          className={cn(
            "flex size-9 items-center justify-center rounded-md text-ink-2 hover:bg-black/5 hover:text-ink focus-visible:outline-2 focus-visible:outline-mustard",
            className,
          )}
        >
          <MoreHorizontal className="size-4" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52" onClick={(e) => e.stopPropagation()}>
        <DropdownMenuItem onSelect={() => open("note", deal)}>Add note</DropdownMenuItem>
        {openDeal && (
          <>
            <DropdownMenuItem onSelect={() => open("next_step", deal)}>Set next step</DropdownMenuItem>
            {canMove && <DropdownMenuItem onSelect={() => open("move", deal)}>Move stage</DropdownMenuItem>}
            <DropdownMenuItem onSelect={() => open("dead", deal)}>Mark as dead</DropdownMenuItem>
            {deal.onHold ? (
              <DropdownMenuItem onSelect={() => run(() => takeOffHold(deal.id))}>Take off hold</DropdownMenuItem>
            ) : (
              <DropdownMenuItem onSelect={() => open("hold", deal)}>Put on hold</DropdownMenuItem>
            )}
            {deal.hasAlert && <DropdownMenuItem onSelect={() => open("snooze", deal)}>Snooze alert</DropdownMenuItem>}
            {deal.snoozed && <DropdownMenuItem onSelect={() => run(() => unsnooze(deal.id))}>Unsnooze</DropdownMenuItem>}
          </>
        )}
        {role === "manager" && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={() => open("reassign", deal)}>Reassign…</DropdownMenuItem>
            {openDeal && <DropdownMenuItem onSelect={() => open("flag", deal)}>Flag as priority</DropdownMenuItem>}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => router.push(`/deals/${deal.id}`)}>Open deal</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
