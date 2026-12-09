import { getServiceName } from "@/lib/services";
import { DispatchOffer, Incident, IncidentEvent, ServiceDispatch } from "@/types/incidents";
import { PlatformDatabase } from "@/types/platform";

export function getConfiguredPriorityWindowMs(db?: PlatformDatabase): number {
  const envVal = Number(process.env.DISPATCH_PRIORITY_WINDOW_MS);
  if (Number.isFinite(envVal) && envVal >= 1000 && envVal <= 60000) {
    return envVal;
  }
  const dbVal = db?.config?.priorityWindowMs;
  if (dbVal && dbVal >= 1000 && dbVal <= 60000) {
    return dbVal;
  }
  return 30000;
}

export function recordDispatchEvent(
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

export function notifyProviderOffer(
  db: PlatformDatabase,
  providerId: string,
  incident: Incident,
  dispatch: ServiceDispatch,
  offer: DispatchOffer,
  nowIso: string
): void {
  const provider = db.providerProfiles.find((p) => p.id === providerId);
  if (!provider) return;
  const svcName = getServiceName(dispatch.serviceId);
  db.notifications.unshift({
    id: `notif-${Date.now()}-${provider.userId}-${Math.random().toString(36).slice(2, 5)}`,
    userId: provider.userId,
    title: `Dispatch Offer · ${svcName}`,
    message: `${incident.urgency} priority · ${offer.distanceKm} km · ETA ${offer.etaMinutes}m`,
    incidentId: incident.id,
    dispatchId: dispatch.id,
    read: false,
    createdAt: nowIso,
  });
}
