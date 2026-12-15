// Agent pages: Daily Brief, Action Queue, My Deals. The manager is sent to her home.
import { AppShell } from "@/components/layout/app-shell";
import { requireAgentPage } from "@/lib/auth";

export default async function AgentLayout({ children }: { children: React.ReactNode }) {
  const user = await requireAgentPage();
  return <AppShell user={user}>{children}</AppShell>;
}
