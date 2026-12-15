// My Deals (SPEC 9.5): the agent's deals as a board or a list.
import { DealsScreen } from "@/components/deals/deals-screen";
import { requireAgentPage } from "@/lib/auth";

export default async function MyDealsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireAgentPage();
  return <DealsScreen user={user} params={await searchParams} basePath="/deals" />;
}
