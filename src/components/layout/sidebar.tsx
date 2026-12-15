"use client";
// Desktop sidebar (SPEC 9.1): resizable 200–320px, collapses to a 64px icon rail.
// Width and collapsed state live in localStorage.
import { ChevronsLeft, ChevronsRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { isTabActive, tabsFor } from "./nav";
import { ProfileMenu, type ShellUser } from "./profile-menu";

const MIN = 200;
const MAX = 320;
const RAIL = 64;
const KEY_WIDTH = "closer.sidebar.width";
const KEY_COLLAPSED = "closer.sidebar.collapsed";

function readStored(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStored(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage can be blocked; the sidebar still works for this visit.
  }
}

function useSidebarSize() {
  const [width, setWidth] = useState(232);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const storedWidth = Number(readStored(KEY_WIDTH));
    // Restoring saved UI state once on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (storedWidth >= MIN && storedWidth <= MAX) setWidth(storedWidth);
    setCollapsed(readStored(KEY_COLLAPSED) === "1");
  }, []);

  function changeWidth(next: number) {
    const clamped = Math.min(MAX, Math.max(MIN, Math.round(next)));
    setWidth(clamped);
    writeStored(KEY_WIDTH, String(clamped));
  }

  function toggle() {
    setCollapsed((c) => {
      writeStored(KEY_COLLAPSED, c ? "0" : "1");
      return !c;
    });
  }

  return { width, collapsed, changeWidth, toggle };
}

function ResizeHandle({ onResize }: { onResize: (width: number) => void }) {
  const dragging = useRef(false);
  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label="Resize sidebar"
      className="absolute inset-y-0 -right-1 w-2 cursor-col-resize hover:bg-mustard/40"
      onPointerDown={(e) => {
        dragging.current = true;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        if (dragging.current) onResize(e.clientX);
      }}
      onPointerUp={() => {
        dragging.current = false;
      }}
    />
  );
}

export function Sidebar({ user, queueCount }: { user: ShellUser; queueCount: number }) {
  const pathname = usePathname();
  const { width, collapsed, changeWidth, toggle } = useSidebarSize();
  const tabs = tabsFor(user.role);

  return (
    <aside
      className="sticky top-0 hidden h-screen shrink-0 flex-col bg-charcoal text-side-text md:flex"
      style={{ width: collapsed ? RAIL : width }}
    >
      <div className={cn("flex h-16 items-center px-4", collapsed ? "justify-center px-0" : "justify-between")}>
        {!collapsed && <span className="text-2xl font-bold text-mustard-logo">Closer</span>}
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          className="rounded-md p-2 text-side-muted hover:bg-charcoal-2 hover:text-side-text"
        >
          {collapsed ? <ChevronsRight className="size-4" /> : <ChevronsLeft className="size-4" />}
        </button>
      </div>

      <nav className="mt-2 flex flex-col gap-1" aria-label="Main">
        {tabs.map((tab) => {
          const active = isTabActive(tab, pathname, user.role);
          const count = tab.showCount ? queueCount : 0;
          const link = (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-11 items-center gap-3 border-l-4 px-4 text-[15px]",
                active
                  ? "border-mustard bg-charcoal-2 text-side-text"
                  : "border-transparent text-side-muted hover:bg-charcoal-2/60 hover:text-side-text",
                collapsed && "justify-center px-0",
              )}
            >
              <tab.icon className="size-5 shrink-0" aria-hidden />
              {!collapsed && <span className="flex-1 truncate">{tab.label}</span>}
              {count > 0 && (
                <span
                  className={cn(
                    "rounded-full bg-count px-1.5 text-xs font-semibold leading-5 text-white",
                    collapsed && "absolute top-1 right-2 min-w-5 text-center",
                  )}
                  aria-label={`${count} need you`}
                >
                  {count}
                </span>
              )}
            </Link>
          );
          if (!collapsed) return link;
          return (
            <Tooltip key={tab.href}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right">{tab.label}</TooltipContent>
            </Tooltip>
          );
        })}
      </nav>

      <div className="flex-1" />
      <ProfileMenu user={user} collapsed={collapsed} />
      {!collapsed && <ResizeHandle onResize={changeWidth} />}
    </aside>
  );
}
