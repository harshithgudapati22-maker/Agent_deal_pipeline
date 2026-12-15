// Manager pages: Team Overview, Day-End Report, Team Deals. Agents are sent to their home.
import { AppShell } from "@/components/layout/app-shell";
import { requireManagerPage } from "@/lib/auth";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireManagerPage();
  return <AppShell user={user}>{children}</AppShell>;
}
