"use client";
// Board | List toggle (remembered in a cookie), the Columns menu, and a helper that remembers
// the last list URL so the Deal page's Back link returns with the same filters.
import { Columns3, KanbanSquare, List } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { OPTIONAL_COLUMNS, type OptionalColumn } from "./deal-table";

export const VIEW_COOKIE = "closer_deals_view";
export const BACK_KEY = "closer.deals.back";

/** Remembers the chosen view for next time (read by the server on /deals). */
function rememberView(v: string) {
  document.cookie = `${VIEW_COOKIE}=${v}; path=/; max-age=31536000; samesite=lax`;
}

export function ViewToggle({ view, boardHref, listHref }: { view: "board" | "list"; boardHref: string; listHref: string }) {
  const item = (v: "board" | "list", href: string, label: string, Icon: typeof List) => (
    <Link
      href={href}
      onClick={() => rememberView(v)}
      aria-current={view === v ? "true" : undefined}
      className={cn(
        "flex h-9 items-center gap-1.5 rounded-md px-3 text-sm font-medium",
        view === v ? "bg-white text-ink shadow-sm" : "text-ink-2 hover:text-ink",
      )}
    >
      <Icon className="size-4" aria-hidden /> {label}
    </Link>
  );
  return (
    <div className="flex rounded-lg border border-line bg-[#F3EFE6] p-0.5" role="group" aria-label="View">
      {item("board", boardHref, "Board", KanbanSquare)}
      {item("list", listHref, "List", List)}
    </div>
  );
}

export function ColumnsMenu({ selected, currentHref }: { selected: OptionalColumn[]; currentHref: string }) {
  const router = useRouter();
  const toggle = (c: OptionalColumn) => {
    const next = selected.includes(c) ? selected.filter((x) => x !== c) : [...selected, c];
    const url = new URL(currentHref, window.location.origin);
    if (next.length) url.searchParams.set("cols", next.join(","));
    else url.searchParams.delete("cols");
    router.replace(url.pathname + url.search, { scroll: false });
  };
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className="hidden h-10 border-input bg-white md:inline-flex">
          <Columns3 className="size-4" /> Columns
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {(Object.keys(OPTIONAL_COLUMNS) as OptionalColumn[]).map((c) => (
          <DropdownMenuCheckboxItem key={c} checked={selected.includes(c)} onSelect={(e) => e.preventDefault()} onCheckedChange={() => toggle(c)}>
            {OPTIONAL_COLUMNS[c]}
          </DropdownMenuCheckboxItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** Remember this list's URL (with filters) for the Deal page's Back link. */
export function RememberListUrl({ url }: { url: string }) {
  useEffect(() => {
    try {
      window.sessionStorage.setItem(BACK_KEY, url);
    } catch {
      // Storage blocked: Back falls back to the plain list.
    }
  }, [url]);
  return null;
}
