"use client";
// One place that opens the right popup for any card, row, or button.
// Saves rendering every popup once per card on the board.
import { createContext, useContext, useState, useTransition } from "react";
import { toast } from "sonner";
import type { ActionResult } from "@/lib/actions/run";
import type { DealLite } from "@/lib/deal-view";
import type { Stage } from "@/lib/rules/stages";
import { MoveDialog } from "./move-dialog";
import { CloseDateDialog, EodDialog, FlagDialog, HoldDialog, ReassignDialog, SnoozeDialog } from "./status-dialogs";
import { DoneDialog, NextStepDialog, NoteDialog, RescheduleDialog } from "./step-dialogs";

export type DialogKind =
  | "note"
  | "next_step"
  | "done"
  | "reschedule"
  | "move"
  | "dead"
  | "close"
  | "hold"
  | "snooze"
  | "flag"
  | "reassign"
  | "close_date";

type OpenDialog = { kind: DialogKind; deal: DealLite } | { kind: "eod"; workDate: string } | null;

type DealActions = {
  role: "agent" | "manager";
  today: string;
  agents: { id: string; name: string }[];
  open: (kind: DialogKind, deal: DealLite) => void;
  openEod: (workDate: string) => void;
  /** Run a one-click action (Acknowledge, Unsnooze, Take off hold) with a toast. */
  run: (action: () => Promise<ActionResult>) => void;
  pending: boolean;
};

const Ctx = createContext<DealActions | null>(null);

export function useDealActions(): DealActions {
  const value = useContext(Ctx);
  if (!value) throw new Error("useDealActions must be used inside DealActionsProvider");
  return value;
}

export function DealActionsProvider({
  role,
  today,
  agents,
  children,
}: {
  role: "agent" | "manager";
  today: string;
  agents: { id: string; name: string }[];
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [pending, start] = useTransition();
  const close = () => setDialog(null);

  function run(action: () => Promise<ActionResult>) {
    start(async () => {
      const result = await action();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  const value: DealActions = {
    role,
    today,
    agents,
    open: (kind, deal) => setDialog({ kind, deal }),
    openEod: (workDate) => setDialog({ kind: "eod", workDate }),
    run,
    pending,
  };

  return (
    <Ctx.Provider value={value}>
      {children}
      {dialog && <ActiveDialog dialog={dialog} today={today} agents={agents} onClose={close} />}
    </Ctx.Provider>
  );
}

const MOVE_TARGET: Partial<Record<DialogKind, Stage>> = { dead: "dead", close: "closed" };

function ActiveDialog({
  dialog,
  today,
  agents,
  onClose,
}: {
  dialog: NonNullable<OpenDialog>;
  today: string;
  agents: { id: string; name: string }[];
  onClose: () => void;
}) {
  if (dialog.kind === "eod") return <EodDialog workDate={dialog.workDate} onClose={onClose} />;
  const props = { deal: dialog.deal, today, onClose };
  switch (dialog.kind) {
    case "note":
      return <NoteDialog {...props} />;
    case "next_step":
      return <NextStepDialog {...props} />;
    case "done":
      return <DoneDialog {...props} />;
    case "reschedule":
      return <RescheduleDialog {...props} />;
    case "move":
    case "dead":
    case "close":
      return <MoveDialog {...props} initialTo={MOVE_TARGET[dialog.kind]} />;
    case "hold":
      return <HoldDialog {...props} />;
    case "snooze":
      return <SnoozeDialog {...props} />;
    case "flag":
      return <FlagDialog {...props} />;
    case "reassign":
      return <ReassignDialog {...props} agents={agents} />;
    case "close_date":
      return <CloseDateDialog {...props} />;
  }
}
