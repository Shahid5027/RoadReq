import {
  calculateDistanceKm,
  estimateEtaMinutes,
  isWithinOperatingHours,
} from "@/lib/geo";
import { getServiceDefinition } from "@/lib/services";
import { TERMINAL_STATUSES } from "@/lib/state-machine";
import {
  Incident,
  ServiceDispatch,
  UrgencyLevel,
  VehicleInfo,
} from "@/types/incidents";
import { ProviderProfile } from "@/types/providers";
import { ServiceCategoryId } from "@/types/services";

export interface ProviderEvaluation {
  providerId: string;
  providerName: string;
  businessName: string;
  eligible: boolean;
  distanceKm: number;
  etaMinutes: number;
  score: number;
  reason: string;
}

export interface ScoredCandidate {
  provider: ProviderProfile;
  distanceKm: number;
  etaMinutes: number;
  score: number;
}

export function countProviderActiveJobs(
  providerId: string,
  incidents: Incident[]
): number {
  let count = 0;
  for (const inc of incidents) {
    for (const d of inc.dispatches) {
      if (
        d.assignedProviderId === providerId &&
        !TERMINAL_STATUSES.includes(d.status) &&
        d.status !== "PROVIDER_CANCELLED" &&
        d.status !== "NO_PROVIDER_AVAILABLE"
      ) {
        count += 1;
      }
    }
  }
  return count;
}

export function computeReliabilityScore(provider: ProviderProfile): number {
  const ratingNorm =
    provider.ratingCount > 0 ? provider.ratingAverage / 5 : 0.78;
  const totalFinished =
    provider.completedJobsCount + provider.cancelledJobsCount;
  const completionRate =
    totalFinished > 0 ? provider.completedJobsCount / totalFinished : 0.9;
  const acceptanceRate =
    provider.totalOffersCount > 0
      ? provider.acceptedOffersCount / provider.totalOffersCount
      : 0.85;
  return ratingNorm * 0.45 + completionRate * 0.35 + acceptanceRate * 0.2;
}

function checkServiceCompatibility(
  provider: ProviderProfile,
  serviceId: ServiceCategoryId,
  vehicle: VehicleInfo
): string | null {
  const def = getServiceDefinition(serviceId);
  if (!provider.services.includes(serviceId)) {
    return `Does not offer ${def.name}`;
  }
  const hasType = provider.providerTypes.some((t) =>
    def.compatibleProviderTypes.includes(t)
  );
  if (!hasType) {
    return `Provider type incompatible with ${def.name}`;
  }

  if (
    provider.capabilities.vehicleClasses.length > 0 &&
    !provider.capabilities.vehicleClasses.includes(vehicle.vehicleClass)
  ) {
    return `Does not support vehicle class ${vehicle.vehicleClass}`;
  }

  if (
    def.requiresEvSpecs &&
    vehicle.evConnector !== "NONE" &&
    provider.providerTypes.some(
      (t) => t === "mobile_ev_operator" || t === "charging_station"
    )
  ) {
    if (
      provider.capabilities.evConnectors.length > 0 &&
      !provider.capabilities.evConnectors.includes(vehicle.evConnector)
    ) {
      return `Incompatible EV connector (needs ${vehicle.evConnector})`;
    }
  }

  if (
    serviceId === "fuel-delivery" &&
    (vehicle.fuelType === "PETROL" || vehicle.fuelType === "DIESEL") &&
    provider.capabilities.fuelTypes.length > 0 &&
    !provider.capabilities.fuelTypes.includes(vehicle.fuelType)
  ) {
    return `Does not carry ${vehicle.fuelType}`;
  }

  return null;
}

export function evaluateAndRankProviders(params: {
  serviceId: ServiceCategoryId;
  urgency: UrgencyLevel;
  vehicle: VehicleInfo;
  customerLat: number;
  customerLng: number;
  providers: ProviderProfile[];
  incidents: Incident[];
  excludeProviderIds: string[];
  nowMs: number;
}): { candidates: ScoredCandidate[]; audit: ProviderEvaluation[] } {
  const {
    serviceId,
    urgency,
    vehicle,
    customerLat,
    customerLng,
    providers,
    incidents,
    excludeProviderIds,
    nowMs,
  } = params;

  const isStationOnly = serviceId === "charging-station-session";
  const candidates: ScoredCandidate[] = [];
  const audit: ProviderEvaluation[] = [];

  for (const p of providers) {
    const distanceKm = calculateDistanceKm(
      customerLat,
      customerLng,
      p.location.lat,
      p.location.lng
    );
    const etaMinutes = estimateEtaMinutes(distanceKm, urgency, isStationOnly);

    const reject = (reason: string) => {
      audit.push({
        providerId: p.id,
        providerName: p.fullName,
        businessName: p.businessName,
        eligible: false,
        distanceKm,
        etaMinutes,
        score: 0,
        reason,
      });
    };

    if (excludeProviderIds.includes(p.id)) {
      reject("Excluded: previously rejected or released this dispatch");
      continue;
    }
    if (p.approvalStatus !== "APPROVED") {
      reject(`Excluded: approval status is ${p.approvalStatus}`);
      continue;
    }
    if (p.isSuspended) {
      reject("Excluded: provider account suspended");
      continue;
    }
    if (!p.isOnline) {
      reject("Excluded: provider is offline");
      continue;
    }
    const compatIssue = checkServiceCompatibility(p, serviceId, vehicle);
    if (compatIssue) {
      reject(`Excluded: ${compatIssue}`);
      continue;
    }
    if (distanceKm > p.serviceRadiusKm) {
      reject(`Excluded: ${distanceKm} km exceeds ${p.serviceRadiusKm} km radius`);
      continue;
    }
    if (!isWithinOperatingHours(p.operatingHours, nowMs)) {
      reject("Excluded: outside operating hours");
      continue;
    }

    const activeJobs = countProviderActiveJobs(p.id, incidents);
    if (activeJobs >= p.maxActiveJobs) {
      reject(`Excluded: at capacity (${activeJobs}/${p.maxActiveJobs})`);
      continue;
    }

    const distNorm = Math.max(0, 1 - distanceKm / Math.max(p.serviceRadiusKm, 10));
    const etaNorm = Math.max(0, 1 - etaMinutes / 60);
    const reliability = computeReliabilityScore(p);
    const workloadNorm = (p.maxActiveJobs - activeJobs) / p.maxActiveJobs;
    const urgencyDistWeight = urgency === "CRITICAL" ? 0.5 : 0.38;
    const reliabilityWeight = urgency === "CRITICAL" ? 0.25 : 0.32;
    const workloadWeight = 0.15;
    const etaWeight = 1 - urgencyDistWeight - reliabilityWeight - workloadWeight;

    const rawScore =
      distNorm * urgencyDistWeight +
      etaNorm * etaWeight +
      reliability * reliabilityWeight +
      workloadNorm * workloadWeight;

    const score = Math.round(rawScore * 1000) / 10;

    candidates.push({ provider: p, distanceKm, etaMinutes, score });
    audit.push({
      providerId: p.id,
      providerName: p.fullName,
      businessName: p.businessName,
      eligible: true,
      distanceKm,
      etaMinutes,
      score,
      reason: `Eligible (${distanceKm} km, ETA ${etaMinutes}m, score ${score})`,
    });
  }

  candidates.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.distanceKm !== b.distanceKm) return a.distanceKm - b.distanceKm;
    return b.provider.ratingAverage - a.provider.ratingAverage;
  });

  return { candidates, audit };
}

export function buildDispatchFare(
  serviceId: ServiceCategoryId,
  distanceKm: number,
  urgency: UrgencyLevel
): ServiceDispatch["fare"] {
  const def = getServiceDefinition(serviceId);
  const baseDispatchFeeInr = def.baseFareInr;
  const distanceFeeInr = Math.round(distanceKm * 18);
  const serviceChargeInr = urgency === "CRITICAL" ? 150 : urgency === "HIGH" ? 75 : 0;
  const subtotal = baseDispatchFeeInr + distanceFeeInr + serviceChargeInr;
  const taxInr = Math.round(subtotal * 0.18);
  return {
    baseDispatchFeeInr,
    distanceFeeInr,
    serviceChargeInr,
    partsOrEnergyInr: 0,
    taxInr,
    totalInr: subtotal + taxInr,
    notes: `${def.name} base dispatch + ${distanceKm} km distance fee`,
  };
}
