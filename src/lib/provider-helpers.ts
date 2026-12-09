import { Incident, ServiceDispatch } from "@/types/incidents";

export interface DispatchItem {
  incident: Incident;
  dispatch: ServiceDispatch;
}

export function partitionProviderDispatches(
  incidents: Incident[],
  providerId?: string
): {
  incomingOffers: DispatchItem[];
  activeJobs: DispatchItem[];
  completedJobs: DispatchItem[];
  totalEarnings: number;
} {
  if (!providerId) {
    return { incomingOffers: [], activeJobs: [], completedJobs: [], totalEarnings: 0 };
  }
  const incomingOffers: DispatchItem[] = [];
  const activeJobs: DispatchItem[] = [];
  const completedJobs: DispatchItem[] = [];

  for (const incident of incidents) {
    for (const dispatch of incident.dispatches) {
      if (dispatch.status === "OFFERED" && dispatch.currentOfferProviderId === providerId) {
        incomingOffers.push({ incident, dispatch });
      } else if (dispatch.assignedProviderId === providerId) {
        if (dispatch.status === "COMPLETED") {
          completedJobs.push({ incident, dispatch });
        } else if (!["CUSTOMER_CANCELLED", "FAILED"].includes(dispatch.status)) {
          activeJobs.push({ incident, dispatch });
        }
      }
    }
  }

  const totalEarnings = completedJobs.reduce(
    (sum, j) =>
      sum +
      (j.dispatch.quote?.status === "APPROVED"
        ? j.dispatch.quote.amountInr
        : j.dispatch.fare.totalInr),
    0
  );

  return { incomingOffers, activeJobs, completedJobs, totalEarnings };
}
