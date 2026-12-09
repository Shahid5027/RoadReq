import { advanceDispatchPriority } from "@/lib/dispatch/engine";
import { recordDispatchEvent } from "@/lib/dispatch/helpers";
import { countProviderActiveJobs } from "@/lib/dispatch/scoring";
import { getServiceName } from "@/lib/services";
import { assertValidLifecycleTransition, deriveIncidentStatus } from "@/lib/state-machine";
import { Incident, ServiceDispatch } from "@/types/incidents";
import { PlatformDatabase } from "@/types/platform";
import { ProviderProfile } from "@/types/providers";

export function acceptOfferAtomically(params: {
  dispatch: ServiceDispatch;
  incident: Incident;
  provider: ProviderProfile;
  db: PlatformDatabase;
  nowMs: number;
}): { ok: true } | { ok: false; error: string; status: 403 | 409 } {
  const { dispatch, incident, provider, db, nowMs } = params;
  advanceDispatchPriority(dispatch, incident, db, nowMs);

  if (dispatch.assignedProviderId) {
    return { ok: false, error: "Dispatch already assigned to another provider", status: 409 };
  }
  if (dispatch.status !== "OFFERED") {
    return { ok: false, error: `Dispatch is ${dispatch.status}`, status: 409 };
  }
  if (!provider.isOnline || provider.isSuspended || provider.approvalStatus !== "APPROVED") {
    return { ok: false, error: "Provider must be online, approved, and active", status: 403 };
  }

  const activeJobs = countProviderActiveJobs(provider.id, db.incidents);
  if (activeJobs >= provider.maxActiveJobs) {
    return { ok: false, error: `Capacity reached (${activeJobs}/${provider.maxActiveJobs})`, status: 409 };
  }

  const myOffer = dispatch.offers.find((o) => o.providerId === provider.id && o.status === "OFFERED");
  if (!myOffer || dispatch.currentOfferProviderId !== provider.id) {
    return { ok: false, error: "Offer not active for your account", status: 409 };
  }

  const nowIso = new Date(nowMs).toISOString();
  assertValidLifecycleTransition("OFFERED", "ACCEPTED");
  myOffer.status = "ACCEPTED";
  myOffer.respondedAt = nowIso;
  for (const offer of dispatch.offers) {
    if (offer.id !== myOffer.id && offer.status === "PENDING") offer.status = "CANCELLED";
  }

  dispatch.status = "ACCEPTED";
  dispatch.assignedProviderId = provider.id;
  dispatch.assignedProviderName = provider.fullName;
  dispatch.assignedBusinessName = provider.businessName;
  dispatch.assignedProviderPhone = provider.phone;
  dispatch.currentOfferProviderId = null;
  dispatch.currentOfferRank = null;
  dispatch.etaMinutes = myOffer.etaMinutes;
  dispatch.providerLiveLocation = {
    lat: provider.location.lat,
    lng: provider.location.lng,
    updatedAt: nowIso,
  };
  dispatch.updatedAt = nowIso;
  provider.acceptedOffersCount += 1;

  recordDispatchEvent(dispatch, incident, db, {
    actorRole: "provider",
    actorId: provider.userId,
    actorName: provider.businessName,
    eventType: "OFFER_ACCEPTED",
    fromStatus: "OFFERED",
    toStatus: "ACCEPTED",
    message: `${provider.businessName} accepted ${getServiceName(dispatch.serviceId)}.`,
    createdAt: nowIso,
  });

  db.notifications.unshift({
    id: `notif-${nowMs}-${incident.customerId}`,
    userId: incident.customerId,
    title: "Responder Assigned",
    message: `${provider.businessName} accepted ${getServiceName(dispatch.serviceId)}. ETA ${myOffer.etaMinutes}m.`,
    incidentId: incident.id,
    dispatchId: dispatch.id,
    read: false,
    createdAt: nowIso,
  });

  incident.status = deriveIncidentStatus(incident.dispatches);
  incident.updatedAt = nowIso;
  return { ok: true };
}
