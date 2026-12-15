"use client";
// Phone navigation (SPEC 9.1): charcoal bottom tab bar with a Demo item, and a small top bar
// with the profile picture top-right.
import { Clock } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { cn } from "@/lib/utils";
import { DemoControls } from "./demo-controls";
import { isTabActive, tabsFor } from "./nav";
import { ProfileMenu, type ShellUser } from "./profile-menu";

export function MobileTopBar({ user }: { user: ShellUser }) {
  return (
    <div className="flex h-12 items-center justify-between bg-charcoal px-4 md:hidden">
      <span className="text-xl font-bold text-mustard-logo">Closer</span>
      <ProfileMenu user={user} compact />
    </div>
  );
}

export function MobileTabBar({ user, queueCount, demoTime }: { user: ShellUser; queueCount: number; demoTime: string }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-40 flex h-16 items-stretch bg-charcoal pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      {tabsFor(user.role).map((tab) => {
        const active = isTabActive(tab, pathname, user.role);
        const count = tab.showCount ? queueCount : 0;
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative flex flex-1 flex-col items-center justify-center gap-0.5 border-t-2 text-xs",
              active ? "border-mustard text-side-text" : "border-transparent text-side-muted",
            )}
          >
            <tab.icon className="size-5" aria-hidden />
            <span className="truncate">{tab.label}</span>
            {count > 0 && (
              <span className="absolute top-1.5 left-1/2 ml-2 min-w-5 rounded-full bg-count px-1 text-center text-[11px] font-semibold leading-5 text-white">
                {count}
              </span>
            )}
          </Link>
        );
      })}
      <div className="my-3 w-px bg-charcoal-2" aria-hidden />
      <Sheet>
        <SheetTrigger asChild>
          <button type="button" className="flex w-16 flex-col items-center justify-center gap-0.5 text-xs text-[#9a958c]">
            <Clock className="size-5" aria-hidden />
            Demo
          </button>
        </SheetTrigger>
        <SheetContent side="bottom" className="rounded-t-2xl pb-8">
          <SheetHeader>
            <SheetTitle>Demo</SheetTitle>
          </SheetHeader>
          <div className="px-4">
            <DemoControls demoTime={demoTime} />
          </div>
        </SheetContent>
      </Sheet>
    </nav>
  );
}
