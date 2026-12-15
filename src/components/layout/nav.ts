// The three tabs for each role (SPEC 9.1), shared by the sidebar and the phone tab bar.
import { BarChart3, Bell, Briefcase, FileText, Sun, type LucideIcon } from "lucide-react";

export type NavTab = { href: string; label: string; icon: LucideIcon; showCount?: boolean };

export const AGENT_TABS: NavTab[] = [
  { href: "/brief", label: "Daily Brief", icon: Sun },
  { href: "/queue", label: "Action Queue", icon: Bell, showCount: true },
  { href: "/deals", label: "My Deals", icon: Briefcase },
];

export const MANAGER_TABS: NavTab[] = [
  { href: "/overview", label: "Team Overview", icon: BarChart3 },
  { href: "/report", label: "Day-End Report", icon: FileText },
  { href: "/team-deals", label: "Team Deals", icon: Briefcase },
];

export function tabsFor(role: "agent" | "manager"): NavTab[] {
  return role === "manager" ? MANAGER_TABS : AGENT_TABS;
}

/** The Deal page lights up the deals tab. */
export function isTabActive(tab: NavTab, pathname: string, role: "agent" | "manager"): boolean {
  if (pathname === tab.href) return true;
  const dealsTab = role === "manager" ? "/team-deals" : "/deals";
  return tab.href === dealsTab && pathname.startsWith("/deals/");
}
