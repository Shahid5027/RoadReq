import {
  AIDiagnosis,
  Consultation,
  RepairQuote,
  ServiceReview,
  UploadedMedia,
  UserRole,
} from "@/types/platform";
import {
  DivisionId,
  EvConnectorType,
  FuelType,
  ProviderType,
  ServiceCategoryId,
  VehicleClass,
} from "@/types/services";

export type IncidentLifecycleStatus =
  | "CREATED"
  | "MATCHING"
  | "OFFERED"
  | "ACCEPTED"
  | "PROVIDER_EN_ROUTE"
  | "ARRIVED"
  | "IN_PROGRESS"
  | "COMPLETED"
  | "CUSTOMER_CANCELLED"
  | "PROVIDER_CANCELLED"
  | "NO_PROVIDER_AVAILABLE"
  | "FAILED";

export type UrgencyLevel = "STANDARD" | "HIGH" | "CRITICAL";

export interface VehicleInfo {
  vehicleClass: VehicleClass;
  fuelType: FuelType;
  makeModel: string;
  plateNumber: string;
  evConnector: EvConnectorType;
  batteryPercent?: number;
}

export interface IncidentLocation {
  areaName: string;
  address: string;
  lat: number;
  lng: number;
  source: "GPS" | "MAP_PIN" | "MANUAL";
  landmark?: string;
}

export type DispatchOfferStatus =
  | "PENDING"
  | "OFFERED"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "CANCELLED";

export interface DispatchOffer {
  id: string;
  dispatchId: string;
  providerId: string;
  providerName: string;
  businessName: string;
  providerTypes: ProviderType[];
  rank: number;
  score: number;
  distanceKm: number;
  etaMinutes: number;
  status: DispatchOfferStatus;
  offeredAt?: string;
  windowStartsAt?: string;
  windowEndsAt?: string;
  respondedAt?: string;
  rejectionReason?: string;
}

export interface IncidentEvent {
  id: string;
  incidentId: string;
  dispatchId?: string;
  actorRole: UserRole | "system";
  actorId?: string;
  actorName: string;
  eventType: string;
  fromStatus?: IncidentLifecycleStatus;
  toStatus?: IncidentLifecycleStatus;
  message: string;
  createdAt: string;
}

export interface FareBreakdown {
  baseDispatchFeeInr: number;
  distanceFeeInr: number;
  serviceChargeInr: number;
  partsOrEnergyInr: number;
  taxInr: number;
  totalInr: number;
  notes: string;
}

export interface ServiceDispatch {
  id: string;
  incidentId: string;
  serviceId: ServiceCategoryId;
  division: DivisionId;
  status: IncidentLifecycleStatus;
  priorityWindowMs: number;
  matchingDeadlineAt?: string;
  cycleCount?: number;
  currentOfferRank: number | null;
  currentOfferProviderId: string | null;
  rejectedProviderIds: string[];
  offers: DispatchOffer[];
  assignedProviderId: string | null;
  assignedProviderName?: string;
  assignedBusinessName?: string;
  assignedProviderPhone?: string;
  providerLiveLocation?: {
    lat: number;
    lng: number;
    updatedAt: string;
  };
  etaMinutes: number | null;
  fare: FareBreakdown;
  quote: RepairQuote | null;
  consultation: Consultation | null;
  cancellationReason?: string;
  failureReason?: string;
  eventHistory: IncidentEvent[];
  createdAt: string;
  updatedAt: string;
}

export type PaymentMethod = "UPI" | "CARD" | "WALLET" | "CASH";
export type PaymentStatus = "PENDING" | "AUTHORIZED" | "PAID" | "REFUNDED";

export interface PaymentRecord {
  id: string;
  incidentId: string;
  customerId: string;
  amountInr: number;
  lineItems: Array<{
    dispatchId: string;
    serviceName: string;
    amountInr: number;
  }>;
  method: PaymentMethod;
  status: PaymentStatus;
  transactionRef: string;
  paidAt?: string;
  createdAt: string;
}

export type DisputeStatus = "OPEN" | "UNDER_REVIEW" | "RESOLVED" | "DISMISSED";

export interface DisputeTicket {
  id: string;
  incidentId: string;
  dispatchId?: string;
  openedByUserId: string;
  openedByRole: "customer" | "provider";
  openedByName: string;
  reason: string;
  description: string;
  status: DisputeStatus;
  resolutionNote?: string;
  resolvedByAdminName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Incident {
  id: string;
  referenceCode: string;
  customerId: string;
  customerName: string;
  customerPhone: string;
  title: string;
  description: string;
  urgency: UrgencyLevel;
  vehicle: VehicleInfo;
  location: IncidentLocation;
  media: UploadedMedia[];
  diagnosis: AIDiagnosis | null;
  dispatches: ServiceDispatch[];
  status: IncidentLifecycleStatus;
  payment: PaymentRecord;
  review: ServiceReview | null;
  dispute: DisputeTicket | null;
  eventHistory: IncidentEvent[];
  createdAt: string;
  updatedAt: string;
}
