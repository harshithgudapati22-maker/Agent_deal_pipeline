"use client";
// Profile area and Log out (SPEC 2 and 9.1). Agents get the end-of-day note popup on log out.
import { LogOut, UserRound } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Textarea } from "@/components/ui/textarea";
import { logout } from "@/lib/actions/session";
import { cn } from "@/lib/utils";

export type ShellUser = {
  id: string;
  name: string;
  role: "agent" | "manager";
  hasNoteToday: boolean;
};

export function Avatar({ className }: { className?: string }) {
  return (
    <span className={cn("flex size-9 shrink-0 items-center justify-center rounded-full bg-[#5a5650] text-side-text", className)}>
      <UserRound className="size-5" aria-hidden />
    </span>
  );
}

function LogoutDialog({ open, onOpenChange, hasNoteToday }: { open: boolean; onOpenChange: (o: boolean) => void; hasNoteToday: boolean }) {
  const [note, setNote] = useState("");
  const [pending, start] = useTransition();

  function leave(withNote: boolean) {
    start(async () => {
      const result = await logout(withNote ? note : undefined);
      if (result && !result.ok) toast.error(result.error);
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{hasNoteToday ? "Log out?" : "Before you go"}</DialogTitle>
          <DialogDescription>
            {hasNoteToday
              ? "Today's end-of-day note is already written."
              : "Write today's end-of-day note: what moved, what's stuck, what Priya should know."}
          </DialogDescription>
        </DialogHeader>
        {!hasNoteToday && (
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            rows={4}
            maxLength={2000}
            placeholder="Sent two offers, title confirmed on one."
            aria-label="End-of-day note"
          />
        )}
        <DialogFooter className="gap-2">
          {hasNoteToday ? (
            <Button onClick={() => leave(false)} disabled={pending}>
              Log out
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => leave(false)} disabled={pending}>
                Log out without note
              </Button>
              <Button onClick={() => leave(true)} disabled={pending || !note.trim()}>
                Save note and log out
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** The menu item list both the sidebar and the phone header use. */
export function ProfileMenu({ user, collapsed, compact }: { user: ShellUser; collapsed?: boolean; compact?: boolean }) {
  const [logoutOpen, setLogoutOpen] = useState(false);
  const [pending, start] = useTransition();

  function onLogout() {
    if (user.role === "agent") setLogoutOpen(true);
    else start(async () => void (await logout()));
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          {compact ? (
            <button type="button" aria-label="Profile" className="rounded-full p-1">
              <Avatar className="size-8" />
            </button>
          ) : (
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-3 border-t border-charcoal-2 px-4 py-4 text-left hover:bg-charcoal-2",
                collapsed && "justify-center px-0",
              )}
            >
              <Avatar />
              {!collapsed && (
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-side-text">{user.name}</span>
                  <span className="block text-sm text-side-muted">{user.role === "manager" ? "Manager" : "Agent"}</span>
                </span>
              )}
            </button>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align={compact ? "end" : "start"} side={compact ? "bottom" : "top"} className="w-52">
          <DropdownMenuLabel>
            {user.name} · {user.role === "manager" ? "Manager" : "Agent"}
          </DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={onLogout} disabled={pending}>
            <LogOut className="size-4" /> Log out
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <LogoutDialog open={logoutOpen} onOpenChange={setLogoutOpen} hasNoteToday={user.hasNoteToday} />
    </>
  );
}
