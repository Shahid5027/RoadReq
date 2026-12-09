import { initializeDispatchMatching, promoteNextOffer } from "@/lib/dispatch/engine";
import { getServiceName } from "@/lib/services";
import { assertValidLifecycleTransition, deriveIncidentStatus } from "@/lib/state-machine";
import { Incident, IncidentEvent, ServiceDispatch } from "@/types/incidents";
import { PlatformDatabase } from "@/types/platform";
import { ProviderProfile } from "@/types/providers";

function pushEvent(
  dispatch: ServiceDispatch,
  incident: Incident,
  db: PlatformDatabase,
  event: Omit<IncidentEvent, "id" | "incidentId" | "dispatchId">
): void {
  const fullEvent: IncidentEvent = {
    id: `evt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    incidentId: incident.id,
    dispatchId: dispatch.id,
    ...event,
  };
  dispatch.eventHistory.push(fullEvent);
  incident.eventHistory.push(fullEvent);
  db.activityLogs.unshift(fullEvent);
}

export function rejectOfferByProvider(params: {
  dispatch: ServiceDispatch;
  incident: Incident;
  provider: ProviderProfile;
  reason?: string;
  db: PlatformDatabase;
  nowMs: number;
}): { ok: true } | { ok: false; error: string; status: 403 | 409 } {
  const { dispatch, incident, provider, reason, db, nowMs } = params;

  if (dispatch.assignedProviderId) {
    return { ok: false, error: "Dispatch already assigned", status: 409 };
  }
  if (dispatch.status !== "OFFERED") {
    return { ok: false, error: `Dispatch is ${dispatch.status}`, status: 409 };
  }

  const offer = dispatch.offers.find((o) => o.providerId === provider.id);
  if (!offer) {
    return { ok: false, error: "No offer found for this provider", status: 403 };
  }
  if (offer.status === "REJECTED" || offer.status === "EXPIRED") {
    return { ok: false, error: "Offer already closed", status: 409 };
  }

  const nowIso = new Date(nowMs).toISOString();
  const wasActive = offer.status === "OFFERED";
  offer.status = "REJECTED";
  offer.respondedAt = nowIso;
  offer.rejectionReason = reason?.trim() || "Declined by provider";

  if (!dispatch.rejectedProviderIds.includes(provider.id)) {
    dispatch.rejectedProviderIds.push(provider.id);
  }

  pushEvent(dispatch, incident, db, {
    actorRole: "provider",
    actorId: provider.userId,
    actorName: provider.businessName,
    eventType: "OFFER_REJECTED",
    message: `${provider.businessName} declined (${offer.rejectionReason}).`,
    createdAt: nowIso,
  });

  if (wasActive) {
    promoteNextOffer(dispatch, incident, db, nowMs);
  } else {
    dispatch.updatedAt = nowIso;
    incident.updatedAt = nowIso;
  }

  return { ok: true };
}

export function cancelDispatchByProvider(params: {
  dispatch: ServiceDispatch;
  incident: Incident;
  provider: ProviderProfile;
  reason?: string;
  autoRequeue?: boolean;
  db: PlatformDatabase;
  nowMs: number;
}): { ok: true } | { ok: false; error: string; status: 403 | 409 } {
  const { dispatch, incident, provider, reason, autoRequeue = true, db, nowMs } = params;

  if (dispatch.assignedProviderId !== provider.id) {
    return { ok: false, error: "Only the assigned provider can cancel this dispatch", status: 403 };
  }
  if (["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(dispatch.status)) {
    return { ok: false, error: `Cannot cancel dispatch from ${dispatch.status}`, status: 409 };
  }

  const nowIso = new Date(nowMs).toISOString();
  const prevStatus = dispatch.status;
  const cleanReason = reason?.trim() || "Provider unavailable";

  assertValidLifecycleTransition(prevStatus, "PROVIDER_CANCELLED");
  dispatch.status = "PROVIDER_CANCELLED";
  dispatch.assignedProviderId = null;
  dispatch.assignedProviderName = undefined;
  dispatch.assignedBusinessName = undefined;
  dispatch.assignedProviderPhone = undefined;
  dispatch.providerLiveLocation = undefined;
  dispatch.cancellationReason = cleanReason;
  dispatch.updatedAt = nowIso;

  if (!dispatch.rejectedProviderIds.includes(provider.id)) {
    dispatch.rejectedProviderIds.push(provider.id);
  }
  provider.cancelledJobsCount += 1;

  const myOffer = dispatch.offers.find((o) => o.providerId === provider.id);
  if (myOffer) {
    myOffer.status = "CANCELLED";
    myOffer.respondedAt = nowIso;
    myOffer.rejectionReason = cleanReason;
  }

  pushEvent(dispatch, incident, db, {
    actorRole: "provider",
    actorId: provider.userId,
    actorName: provider.businessName,
    eventType: "PROVIDER_CANCELLED",
    fromStatus: prevStatus,
    toStatus: "PROVIDER_CANCELLED",
    message: `${provider.businessName} cancelled assignment (${cleanReason}).`,
    createdAt: nowIso,
  });

  db.notifications.unshift({
    id: `notif-${nowMs}-${incident.customerId}`,
    userId: incident.customerId,
    title: "Provider Released Dispatch",
    message: `${provider.businessName} released ${getServiceName(dispatch.serviceId)}. Re-matching next unit.`,
    incidentId: incident.id,
    dispatchId: dispatch.id,
    read: false,
    createdAt: nowIso,
  });

  if (autoRequeue) {
    assertValidLifecycleTransition("PROVIDER_CANCELLED", "MATCHING");
    dispatch.status = "MATCHING";
    initializeDispatchMatching(dispatch, incident, db, nowMs);
  } else {
    incident.status = deriveIncidentStatus(incident.dispatches);
    incident.updatedAt = nowIso;
  }

  return { ok: true };
}

export function requeueDispatch(params: {
  dispatch: ServiceDispatch;
  incident: Incident;
  db: PlatformDatabase;
  nowMs: number;
  actorRole: "customer" | "admin";
  actorName: string;
}): { ok: true } | { ok: false; error: string; status: 409 } {
  const { dispatch, incident, db, nowMs, actorRole, actorName } = params;
  if (
    dispatch.status !== "NO_PROVIDER_AVAILABLE" &&
    dispatch.status !== "PROVIDER_CANCELLED" &&
    dispatch.status !== "FAILED"
  ) {
    return { ok: false, error: `Cannot retry dispatch from status ${dispatch.status}`, status: 409 };
  }

  const nowIso = new Date(nowMs).toISOString();
  const prev = dispatch.status;
  assertValidLifecycleTransition(prev, "MATCHING");
  dispatch.status = "MATCHING";
  dispatch.updatedAt = nowIso;

  pushEvent(dispatch, incident, db, {
    actorRole,
    actorName,
    eventType: "DISPATCH_RETRIED",
    fromStatus: prev,
    toStatus: "MATCHING",
    message: `${actorName} started a fresh 5-minute dispatch cycle.`,
    createdAt: nowIso,
  });

  initializeDispatchMatching(dispatch, incident, db, nowMs, true);
  return { ok: true };
}
