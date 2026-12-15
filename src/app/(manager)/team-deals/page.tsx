// Team Deals (SPEC 9.5): every agent's deals, with the Agent filter, Reassign, and Flag.
import { DealsScreen } from "@/components/deals/deals-screen";
import { requireManagerPage } from "@/lib/auth";

export default async function TeamDealsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireManagerPage();
  return <DealsScreen user={user} params={await searchParams} basePath="/team-deals" />;
}
