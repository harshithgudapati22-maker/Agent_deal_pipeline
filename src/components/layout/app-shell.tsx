// The frame around every signed-in page (SPEC 9.1). Server component.
import { DealActionsProvider } from "@/components/deal/actions/provider";
import type { Agent } from "@/lib/db/schema";
import { getFieldAgents } from "@/lib/db/queries";
import { getAgentDay } from "@/lib/agent-day";
import { getDemoOffset, getNow } from "@/lib/now";
import { formatDemoTime } from "@/lib/rules/format";
import { todayET } from "@/lib/rules/time";
import { DemoBanner, DemoBubble } from "./demo-controls";
import { MobileTabBar, MobileTopBar } from "./mobile-nav";
import type { ShellUser } from "./profile-menu";
import { Sidebar } from "./sidebar";

export async function AppShell({ user, children }: { user: Agent; children: React.ReactNode }) {
  const now = await getNow();
  const [offset, day, fieldAgents] = await Promise.all([getDemoOffset(), getAgentDay(user, now), getFieldAgents()]);
  const demoTime = formatDemoTime(now);
  const shellUser: ShellUser = { id: user.id, name: user.name, role: user.role, hasNoteToday: day.hasNoteToday };

  return (
    <DealActionsProvider
      role={user.role}
      today={todayET(now)}
      agents={fieldAgents.map((a) => ({ id: a.id, name: a.label ?? a.name }))}
    >
      <div className="flex min-h-screen">
        <Sidebar user={shellUser} queueCount={day.queueCount} />
        <div className="flex min-w-0 flex-1 flex-col">
          {offset > 0 && <DemoBanner demoTime={demoTime} />}
          <MobileTopBar user={shellUser} />
          <main className="flex-1 pb-24 md:pb-10">{children}</main>
        </div>
        <DemoBubble demoTime={demoTime} />
        <MobileTabBar user={shellUser} queueCount={day.queueCount} demoTime={demoTime} />
      </div>
    </DealActionsProvider>
  );
}
