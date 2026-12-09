import {
  getConfiguredPriorityWindowMs,
  notifyProviderOffer,
  recordDispatchEvent,
} from "@/lib/dispatch/helpers";
import { buildDispatchFare, evaluateAndRankProviders } from "@/lib/dispatch/scoring";
import { getServiceName } from "@/lib/services";
import { assertValidLifecycleTransition, deriveIncidentStatus } from "@/lib/state-machine";
import { DispatchOffer, Incident, ServiceDispatch } from "@/types/incidents";
import { PlatformDatabase } from "@/types/platform";

export const MATCHING_CYCLE_MS = 5 * 60 * 1000;
export { getConfiguredPriorityWindowMs };

export function initializeDispatchMatching(
  dispatch: ServiceDispatch,
  incident: Incident,
  db: PlatformDatabase,
  nowMs: number,
  resetDeadline = false
): void {
  const nowIso = new Date(nowMs).toISOString();
  const windowMs = dispatch.priorityWindowMs || getConfiguredPriorityWindowMs(db);
  dispatch.priorityWindowMs = windowMs;

  if (!dispatch.matchingDeadlineAt || resetDeadline) {
    dispatch.matchingDeadlineAt = new Date(nowMs + MATCHING_CYCLE_MS).toISOString();
    dispatch.cycleCount = 1;
  } else {
    dispatch.cycleCount = (dispatch.cycleCount ?? 1) + 1;
  }

  if (dispatch.status === "CREATED" || dispatch.status === "OFFERED") {
    const prev = dispatch.status;
    assertValidLifecycleTransition(prev, "MATCHING");
    dispatch.status = "MATCHING";
    recordDispatchEvent(dispatch, incident, db, {
      actorRole: "system",
      actorName: "Dispatch Engine",
      eventType: prev === "OFFERED" ? "CYCLE_RESTARTED" : "MATCHING_STARTED",
      fromStatus: prev,
      toStatus: "MATCHING",
      message:
        prev === "OFFERED"
          ? `Starting cycle #${dispatch.cycleCount} across nearby providers.`
          : `Scoring eligible providers for ${getServiceName(dispatch.serviceId)}.`,
      createdAt: nowIso,
    });
  }

  const { candidates } = evaluateAndRankProviders({
    serviceId: dispatch.serviceId,
    urgency: incident.urgency,
    vehicle: incident.vehicle,
    customerLat: incident.location.lat,
    customerLng: incident.location.lng,
    providers: db.providerProfiles,
    incidents: db.incidents,
    excludeProviderIds: dispatch.rejectedProviderIds,
    nowMs,
  });

  if (candidates.length === 0) {
    transitionNoProvider(dispatch, incident, db, nowMs, "No eligible providers available.");
    return;
  }

  const windowEndIso = new Date(nowMs + windowMs).toISOString();
  const offers: DispatchOffer[] = candidates.map((c, idx) => ({
    id: `offer-${dispatch.id}-c${dispatch.cycleCount}-${c.provider.id}`,
    dispatchId: dispatch.id,
    providerId: c.provider.id,
    providerName: c.provider.fullName,
    businessName: c.provider.businessName,
    providerTypes: c.provider.providerTypes,
    rank: idx + 1,
    score: c.score,
    distanceKm: c.distanceKm,
    etaMinutes: c.etaMinutes,
    status: idx === 0 ? "OFFERED" : "PENDING",
    offeredAt: idx === 0 ? nowIso : undefined,
    windowStartsAt: idx === 0 ? nowIso : undefined,
    windowEndsAt: idx === 0 ? windowEndIso : undefined,
  }));

  const first = offers[0];
  const prevStatus = dispatch.status;
  assertValidLifecycleTransition(prevStatus, "OFFERED");
  dispatch.status = "OFFERED";
  dispatch.offers = offers;
  dispatch.currentOfferRank = 1;
  dispatch.currentOfferProviderId = first.providerId;
  dispatch.etaMinutes = first.etaMinutes;
  dispatch.fare = buildDispatchFare(dispatch.serviceId, first.distanceKm, incident.urgency);
  dispatch.updatedAt = nowIso;

  const firstProv = db.providerProfiles.find((p) => p.id === first.providerId);
  if (firstProv) firstProv.totalOffersCount += 1;

  notifyProviderOffer(db, first.providerId, incident, dispatch, first, nowIso);
  recordDispatchEvent(dispatch, incident, db, {
    actorRole: "system",
    actorName: "Dispatch Engine",
    eventType: "OFFER_SENT",
    fromStatus: prevStatus,
    toStatus: "OFFERED",
    message:
      `Cycle #${dispatch.cycleCount}: ${Math.round(windowMs / 1000)}s offer ` +
      `sent to ${first.businessName} (Rank #1).`,
    createdAt: nowIso,
  });

  incident.status = deriveIncidentStatus(incident.dispatches);
  incident.updatedAt = nowIso;
}

function transitionNoProvider(
  dispatch: ServiceDispatch,
  incident: Incident,
  db: PlatformDatabase,
  atMs: number,
  reasonMsg: string
): void {
  const atIso = new Date(atMs).toISOString();
  assertValidLifecycleTransition(dispatch.status, "NO_PROVIDER_AVAILABLE");
  const prev = dispatch.status;
  dispatch.status = "NO_PROVIDER_AVAILABLE";
  dispatch.currentOfferRank = null;
  dispatch.currentOfferProviderId = null;
  dispatch.updatedAt = atIso;

  recordDispatchEvent(dispatch, incident, db, {
    actorRole: "system",
    actorName: "Dispatch Engine",
    eventType: "NO_PROVIDER_AVAILABLE",
    fromStatus: prev,
    toStatus: "NO_PROVIDER_AVAILABLE",
    message: `${reasonMsg} (${getServiceName(dispatch.serviceId)}).`,
    createdAt: atIso,
  });

  db.notifications.unshift({
    id: `notif-${atMs}-${incident.customerId}`,
    userId: incident.customerId,
    title: "No Provider Accepted",
    message: `${getServiceName(dispatch.serviceId)}: ${reasonMsg} Click Retry to run another 5m cycle.`,
    incidentId: incident.id,
    dispatchId: dispatch.id,
    read: false,
    createdAt: atIso,
  });

  incident.status = deriveIncidentStatus(incident.dispatches);
  incident.updatedAt = atIso;
}

export function promoteNextOffer(
  dispatch: ServiceDispatch,
  incident: Incident,
  db: PlatformDatabase,
  atMs: number
): void {
  const atIso = new Date(atMs).toISOString();
  const nextPending = dispatch.offers.find(
    (o) => o.status === "PENDING" && !dispatch.rejectedProviderIds.includes(o.providerId)
  );

  if (nextPending) {
    const endIso = new Date(atMs + dispatch.priorityWindowMs).toISOString();
    nextPending.status = "OFFERED";
    nextPending.offeredAt = atIso;
    nextPending.windowStartsAt = atIso;
    nextPending.windowEndsAt = endIso;
    dispatch.currentOfferRank = nextPending.rank;
    dispatch.currentOfferProviderId = nextPending.providerId;
    dispatch.etaMinutes = nextPending.etaMinutes;
    dispatch.fare = buildDispatchFare(dispatch.serviceId, nextPending.distanceKm, incident.urgency);
    dispatch.updatedAt = atIso;

    const prov = db.providerProfiles.find((p) => p.id === nextPending.providerId);
    if (prov) prov.totalOffersCount += 1;

    notifyProviderOffer(db, nextPending.providerId, incident, dispatch, nextPending, atIso);
    recordDispatchEvent(dispatch, incident, db, {
      actorRole: "system",
      actorName: "Dispatch Engine",
      eventType: "OFFER_ADVANCED",
      fromStatus: "OFFERED",
      toStatus: "OFFERED",
      message: `Offer advanced to ${nextPending.businessName} (Rank #${nextPending.rank}).`,
      createdAt: atIso,
    });
    incident.status = deriveIncidentStatus(incident.dispatches);
    incident.updatedAt = atIso;
    return;
  }

  const deadlineMs = dispatch.matchingDeadlineAt ? Date.parse(dispatch.matchingDeadlineAt) : 0;
  if (atMs < deadlineMs) {
    initializeDispatchMatching(dispatch, incident, db, atMs, false);
    return;
  }

  transitionNoProvider(
    dispatch,
    incident,
    db,
    atMs,
    "5-minute matching cycle completed with no acceptance"
  );
}

export function advanceDispatchPriority(
  dispatch: ServiceDispatch,
  incident: Incident,
  db: PlatformDatabase,
  nowMs: number
): boolean {
  if (dispatch.status !== "OFFERED" || dispatch.assignedProviderId) return false;
  let changed = false;

  while (dispatch.status === "OFFERED") {
    const activeOffer = dispatch.offers.find((o) => o.status === "OFFERED");
    if (!activeOffer) {
      promoteNextOffer(dispatch, incident, db, nowMs);
      changed = true;
      break;
    }

    const windowEndMs = activeOffer.windowEndsAt ? Date.parse(activeOffer.windowEndsAt) : 0;
    if (nowMs < windowEndMs) break;

    const expiredAtMs = windowEndMs || nowMs;
    const expiredAtIso = new Date(expiredAtMs).toISOString();
    activeOffer.status = "EXPIRED";
    activeOffer.respondedAt = expiredAtIso;

    recordDispatchEvent(dispatch, incident, db, {
      actorRole: "system",
      actorName: "Dispatch Engine",
      eventType: "OFFER_EXPIRED",
      message: `${Math.round(dispatch.priorityWindowMs / 1000)}s window expired for ${activeOffer.businessName}.`,
      createdAt: expiredAtIso,
    });

    promoteNextOffer(dispatch, incident, db, Math.min(nowMs, expiredAtMs));
    changed = true;
  }

  return changed;
}
