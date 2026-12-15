"use client";
// Demo clock controls (SPEC 5.4): a translucent bubble top-right on a computer,
// a bottom sheet from the tab bar on a phone. Forward only.
import { Clock } from "lucide-react";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { demoAdvance, demoJumpTo5pm, demoReset } from "@/lib/actions/demo";
import type { ActionResult } from "@/lib/actions/run";

export function DemoControls({ demoTime }: { demoTime: string }) {
  const [pending, start] = useTransition();

  function run(action: () => Promise<ActionResult>) {
    start(async () => {
      const result = await action();
      if (result.ok) toast.success(result.message);
      else toast.error(result.error);
    });
  }

  return (
    <div className="space-y-3">
      <div>
        <p className="text-sm font-semibold text-ink">Demo clock</p>
        <p className="text-sm text-ink-2">Now: {demoTime} (Eastern)</p>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => demoAdvance(60))}>
          +1 hour
        </Button>
        <Button variant="outline" className="h-11 md:h-9" disabled={pending} onClick={() => run(() => demoAdvance(1440))}>
          +1 day
        </Button>
        <Button variant="outline" className="col-span-2 h-11 md:h-9" disabled={pending} onClick={() => run(demoJumpTo5pm)}>
          Jump to 5 PM
        </Button>
      </div>
      <Button variant="ghost" className="h-11 w-full text-ink-2 md:h-9" disabled={pending} onClick={() => run(demoReset)}>
        Reset demo
      </Button>
      <p className="text-xs text-ink-2">The clock only moves forward. Everyone shares it. Reset puts the data back.</p>
    </div>
  );
}

export function DemoBubble({ demoTime }: { demoTime: string }) {
  return (
    <div className="fixed top-3 right-4 z-40 hidden md:block">
      <Popover>
        <PopoverTrigger asChild>
          <button
            type="button"
            className="flex items-center gap-2 rounded-full border border-line bg-white/55 px-3 py-1.5 text-sm text-ink-2 shadow-sm backdrop-blur transition hover:bg-white hover:text-ink focus-visible:bg-white focus-visible:outline-2 focus-visible:outline-mustard data-[state=open]:bg-white"
          >
            <Clock className="size-4" aria-hidden /> Demo
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-72">
          <DemoControls demoTime={demoTime} />
        </PopoverContent>
      </Popover>
    </div>
  );
}

export function DemoBanner({ demoTime }: { demoTime: string }) {
  const [pending, start] = useTransition();
  return (
    <div className="flex items-center justify-center gap-2 bg-[#dfe6ee] px-4 py-1 text-center text-sm text-[#2f3d4c]">
      <span>Demo time: {demoTime}</span>
      <span aria-hidden>·</span>
      <button
        type="button"
        disabled={pending}
        className="font-semibold underline underline-offset-2"
        onClick={() =>
          start(async () => {
            const result = await demoReset();
            if (result.ok) toast.success(result.message);
          })
        }
      >
        Reset
      </button>
    </div>
  );
}
