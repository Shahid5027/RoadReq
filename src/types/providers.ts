import {
  EvConnectorType,
  ProviderType,
  ServiceCategoryId,
  VehicleClass,
} from "@/types/services";

export type ApprovalStatus = "PENDING" | "APPROVED" | "REJECTED";
export type IdentityVerificationStatus = "UNVERIFIED" | "SUBMITTED" | "VERIFIED";

export interface OperatingHours {
  is24x7: boolean;
  openTime: string; // HH:mm 24h
  closeTime: string; // HH:mm 24h
  activeDays: number[]; // 0 (Sun) - 6 (Sat)
}

export interface ProviderCapabilities {
  evConnectors: EvConnectorType[];
  maxChargingKw: number;
  mobileBatteryKwh: number;
  towingTypes: Array<"FLATBED" | "WHEEL_LIFT" | "HEAVY">;
  fuelTypes: Array<"PETROL" | "DIESEL">;
  tyreServices: Array<"PUNCTURE" | "REPLACEMENT" | "INFLATION">;
  vehicleClasses: VehicleClass[];
}

export interface ProviderLocation {
  areaName: string;
  address: string;
  lat: number;
  lng: number;
  updatedAt: string;
}

export interface ProviderProfile {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  businessName: string;
  logoUrl: string;
  providerTypes: ProviderType[];
  services: ServiceCategoryId[];
  yearsExperience: number;
  location: ProviderLocation;
  serviceRadiusKm: number;
  operatingHours: OperatingHours;
  capabilities: ProviderCapabilities;
  isOnline: boolean;
  isSuspended: boolean;
  maxActiveJobs: number;
  approvalStatus: ApprovalStatus;
  identityVerificationStatus: IdentityVerificationStatus;
  ratingAverage: number;
  ratingCount: number;
  completedJobsCount: number;
  cancelledJobsCount: number;
  acceptedOffersCount: number;
  totalOffersCount: number;
  createdAt: string;
}

export interface StationConnectorPort {
  type: EvConnectorType;
  powerKw: number;
  pricePerKwhInr: number;
  totalPorts: number;
  availablePorts: number;
}

export type StationAvailabilityStatus = "AVAILABLE" | "BUSY" | "OFFLINE";

export interface ChargingStation {
  id: string;
  operatorProviderId: string;
  operatorName: string;
  name: string;
  areaName: string;
  address: string;
  lat: number;
  lng: number;
  connectors: StationConnectorPort[];
  operatingHours: OperatingHours;
  status: StationAvailabilityStatus;
  amenities: string[];
  updatedAt: string;
}
