// The shape of a deal as the screens use it. Safe to import from client components.
import type { Deal, Property } from "@/lib/db/schema";
import type { DealStatus } from "@/lib/rules/alerts";
import type { DealValue } from "@/lib/rules/priority";

export type DealView = {
  deal: Deal;
  property: Property;
  agentName: string;
  status: DealStatus;
  value: DealValue;
  daysInStage: number;
};

/** The small piece of a deal the popups need. Plain data only. */
export type DealLite = {
  id: string;
  address: string;
  city: string;
  agentId: string;
  stage: Deal["stage"];
  nextStepText: string | null;
  nextStepDue: string | null;
  offerPrice: number | null;
  contractPrice: number | null;
  expectedCloseDate: string | null;
  arvEstimate: number | null;
  repairEstimate: number | null;
  onHold: boolean;
  snoozed: boolean;
  hasAlert: boolean;
  flagActive: boolean;
};

export function toLite(view: DealView): DealLite {
  const { deal, property, status } = view;
  return {
    id: deal.id,
    address: property.address,
    city: property.city,
    agentId: deal.agentId,
    stage: deal.stage,
    nextStepText: deal.nextStepText,
    nextStepDue: deal.nextStepDue,
    offerPrice: deal.offerPrice,
    contractPrice: deal.contractPrice,
    expectedCloseDate: deal.expectedCloseDate,
    arvEstimate: property.arvEstimate,
    repairEstimate: property.repairEstimate,
    onHold: deal.onHold,
    snoozed: status.snoozedAlerts.length > 0 || Boolean(deal.snoozeUntil),
    hasAlert: status.alerts.length > 0,
    flagActive: Boolean(deal.flagAt && !deal.flagAcknowledgedAt),
  };
}
