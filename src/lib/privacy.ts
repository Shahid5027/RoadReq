import { Incident, ServiceDispatch } from "@/types/incidents";
import { UserRole } from "@/types/platform";
import { ProviderProfile } from "@/types/providers";

function sanitizeDispatchForProvider(
  dispatch: ServiceDispatch,
  providerId: string
): ServiceDispatch | null {
  if (dispatch.assignedProviderId === providerId) {
    return {
      ...dispatch,
      offers: dispatch.offers.filter((o) => o.providerId === providerId),
    };
  }

  if (
    dispatch.status === "OFFERED" &&
    dispatch.currentOfferProviderId === providerId
  ) {
    const myOffer = dispatch.offers.find((o) => o.providerId === providerId);
    if (myOffer && myOffer.status === "OFFERED") {
      return {
        ...dispatch,
        offers: [myOffer],
        consultation: null,
        quote: null,
      };
    }
  }

  return null;
}

export function sanitizeIncidentForRole(
  incident: Incident,
  role: UserRole,
  userId: string,
  providerProfile?: ProviderProfile | null
): Incident | null {
  if (role === "admin") {
    return incident;
  }

  if (role === "customer") {
    return incident.customerId === userId ? incident : null;
  }

  if (role === "provider" && providerProfile) {
    const visibleDispatches = incident.dispatches
      .map((d) => sanitizeDispatchForProvider(d, providerProfile.id))
      .filter((d): d is ServiceDispatch => d !== null);

    if (visibleDispatches.length === 0) {
      return null;
    }

    const isAssignedToAny = visibleDispatches.some(
      (d) => d.assignedProviderId === providerProfile.id
    );

    if (isAssignedToAny) {
      return {
        ...incident,
        dispatches: visibleDispatches,
      };
    }

    return {
      ...incident,
      customerPhone: "Revealed upon acceptance",
      location: {
        ...incident.location,
        address: `${incident.location.areaName} (Exact address revealed after accept)`,
      },
      dispatches: visibleDispatches,
    };
  }

  return null;
}
