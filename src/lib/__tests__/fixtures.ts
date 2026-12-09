import { buildDispatchFare } from "../dispatch/scoring";
import { Incident, ServiceDispatch } from "@/types/incidents";
import { ProviderProfile } from "@/types/providers";
import { ProviderType, ServiceCategoryId } from "@/types/services";

export function makeProvider(opts: {
  id: string;
  name: string;
  lat: number;
  lng: number;
  providerTypes: ProviderType[];
  services: ServiceCategoryId[];
  radiusKm?: number;
  evConnectors?: ProviderProfile["capabilities"]["evConnectors"];
  is24x7?: boolean;
}): ProviderProfile {
  return {
    id: opts.id,
    userId: `user-${opts.id}`,
    fullName: opts.name,
    phone: "+91 90000 00000",
    businessName: `${opts.name} Unit`,
    logoUrl: "",
    providerTypes: opts.providerTypes,
    services: opts.services,
    yearsExperience: 5,
    location: {
      areaName: "Koramangala",
      address: "Test Hub",
      lat: opts.lat,
      lng: opts.lng,
      updatedAt: new Date().toISOString(),
    },
    serviceRadiusKm: opts.radiusKm ?? 15,
    operatingHours: {
      is24x7: opts.is24x7 ?? true,
      openTime: "09:00",
      closeTime: "18:00",
      activeDays: [0, 1, 2, 3, 4, 5, 6],
    },
    capabilities: {
      evConnectors: opts.evConnectors ?? [],
      maxChargingKw: 60,
      mobileBatteryKwh: 40,
      towingTypes: ["FLATBED"],
      fuelTypes: ["PETROL", "DIESEL"],
      tyreServices: ["PUNCTURE", "REPLACEMENT"],
      vehicleClasses: ["CAR", "SUV", "TWO_WHEELER"],
    },
    isOnline: true,
    isSuspended: false,
    maxActiveJobs: 2,
    approvalStatus: "APPROVED",
    identityVerificationStatus: "VERIFIED",
    ratingAverage: 4.8,
    ratingCount: 15,
    completedJobsCount: 20,
    cancelledJobsCount: 1,
    acceptedOffersCount: 19,
    totalOffersCount: 20,
    createdAt: new Date().toISOString(),
  };
}

export function makeDispatch(
  incidentId: string,
  id: string,
  serviceId: ServiceCategoryId
): ServiceDispatch {
  const now = new Date().toISOString();
  const isEv = serviceId.includes("ev") || serviceId.includes("charging");
  return {
    id,
    incidentId,
    serviceId,
    division: isEv ? "CHARGEHOP" : "ROADRESQ",
    status: "CREATED",
    priorityWindowMs: 30000,
    currentOfferRank: null,
    currentOfferProviderId: null,
    rejectedProviderIds: [],
    offers: [],
    assignedProviderId: null,
    etaMinutes: null,
    fare: buildDispatchFare(serviceId, 2, "HIGH"),
    quote: null,
    consultation: null,
    eventHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function makeIncident(id: string, dispatches: ServiceDispatch[]): Incident {
  const now = new Date().toISOString();
  return {
    id,
    referenceCode: "RR-100001",
    customerId: "cust-1",
    customerName: "Ananya Rao",
    customerPhone: "+91 98450 99999",
    title: "EV flat tyre + depleted battery",
    description: "Rear tyre puncture and 3% SoC",
    urgency: "CRITICAL",
    vehicle: {
      vehicleClass: "SUV",
      fuelType: "EV",
      makeModel: "Tata Nexon EV",
      plateNumber: "KA01EV1234",
      evConnector: "CCS2",
      batteryPercent: 3,
    },
    location: {
      areaName: "Koramangala",
      address: "80 Feet Road, 4th Block",
      lat: 12.9352,
      lng: 77.6245,
      source: "GPS",
    },
    media: [],
    diagnosis: null,
    dispatches,
    status: "CREATED",
    payment: {
      id: "pay-1",
      incidentId: id,
      customerId: "cust-1",
      amountInr: 1200,
      lineItems: [],
      method: "UPI",
      status: "PENDING",
      transactionRef: "TXN-1",
      createdAt: now,
    },
    review: null,
    dispute: null,
    eventHistory: [],
    createdAt: now,
    updatedAt: now,
  };
}
