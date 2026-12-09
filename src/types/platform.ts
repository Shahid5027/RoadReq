import { Incident, IncidentEvent } from "@/types/incidents";
import { ChargingStation, ProviderProfile } from "@/types/providers";
import { ServiceCategoryId } from "@/types/services";

export type UserRole = "customer" | "provider" | "admin";

export interface User {
  id: string;
  email: string;
  passwordHash: string;
  name: string;
  phone: string;
  role: UserRole;
  resetTokenHash?: string;
  resetTokenExpiresAt?: string;
  createdAt: string;
}

export type PublicUser = Omit<
  User,
  "passwordHash" | "resetTokenHash" | "resetTokenExpiresAt"
>;

export interface SavedAddress {
  id: string;
  label: string;
  areaName: string;
  address: string;
  lat: number;
  lng: number;
  isDefault?: boolean;
  source: "GPS" | "MAP_PIN" | "MANUAL";
}

export interface CustomerProfile {
  userId: string;
  defaultArea: string;
  defaultAddress: string;
  lat: number;
  lng: number;
  savedAddresses: SavedAddress[];
}

export interface UploadedMedia {
  id: string;
  name: string;
  mimeType: string;
  sizeBytes: number;
  kind: "image" | "video";
  url: string;
  storagePath: string;
  storageBackend: "SUPABASE_STORAGE" | "LOCAL_DISK";
  uploadedByUserId: string;
  createdAt: string;
}

export interface ToolSuggestion {
  id: string;
  name: string;
  available: boolean;
  isCustom?: boolean;
}

export interface MaterialSuggestion {
  id: string;
  name: string;
  estimatedCostInr: number;
  required: boolean;
  isCustom?: boolean;
}

export interface AIDiagnosis {
  id: string;
  incidentId: string;
  identifiedProblem: string;
  recommendedServices: ServiceCategoryId[];
  possibleCauses: string[];
  severity: "LOW" | "MEDIUM" | "HIGH" | "URGENT";
  estimatedCostMinInr: number;
  estimatedCostMaxInr: number;
  estimatedDurationMinutes: number;
  suggestedMaterials: MaterialSuggestion[];
  suggestedTools: ToolSuggestion[];
  precautions: string[];
  suggestedProcedure: string[];
  confidencePercent: number;
  engineMode: "RULE_ENGINE" | "GEMINI_VISION";
  disclaimer: string;
  createdAt: string;
}

export type CallLifecycleState =
  | "CALL_REQUESTED"
  | "RINGING"
  | "ACCEPTED"
  | "CONNECTING"
  | "CONNECTED"
  | "ENDED"
  | "REJECTED"
  | "MISSED"
  | "FAILED";

export interface WebRTCSignal {
  id: string;
  seq: number;
  senderRole: "customer" | "provider";
  senderUserId: string;
  type: "offer" | "answer" | "ice-candidate" | "hangup";
  payload: unknown;
  createdAt: string;
}

export interface ChatMessage {
  id: string;
  senderRole: UserRole | "system";
  senderName: string;
  text: string;
  createdAt: string;
}

export interface Consultation {
  id: string;
  dispatchId: string;
  callState: CallLifecycleState;
  initiatorRole: "customer" | "provider";
  requestedAt: string;
  acceptedAt?: string;
  connectedAt?: string;
  endedAt?: string;
  durationSeconds: number;
  failureReason?: string;
  signals: WebRTCSignal[];
  messages: ChatMessage[];
}

export type QuoteStatus =
  | "PENDING"
  | "NEGOTIATING"
  | "APPROVED"
  | "REJECTED"
  | "CLOSED";

export interface NegotiationOffer {
  id: string;
  round: number;
  offeredBy: "provider" | "customer";
  actorName: string;
  action:
    | "INITIAL_QUOTE"
    | "COUNTER_OFFER"
    | "REVISED_QUOTE"
    | "ACCEPTED"
    | "REJECTED"
    | "CLOSED";
  labourChargesInr: number;
  materialChargesInr: number;
  additionalChargesInr: number;
  totalAmountInr: number;
  note: string;
  createdAt: string;
}

export interface RepairQuote {
  id: string;
  dispatchId: string;
  providerId: string;
  labourChargesInr: number;
  materialChargesInr: number;
  additionalChargesInr: number;
  amountInr: number;
  breakdownNotes: string;
  validUntil: string;
  status: QuoteStatus;
  awaitingResponseFrom: "customer" | "provider" | null;
  negotiationHistory: NegotiationOffer[];
  createdAt: string;
  updatedAt: string;
  respondedAt?: string;
}

export interface ServiceReview {
  id: string;
  incidentId: string;
  customerId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface NotificationItem {
  id: string;
  userId: string;
  title: string;
  message: string;
  incidentId?: string;
  dispatchId?: string;
  read: boolean;
  createdAt: string;
}

export interface PlatformConfig {
  priorityWindowMs: number;
}

export interface PlatformDatabase {
  version: number;
  lastUpdatedAt: string;
  config: PlatformConfig;
  users: User[];
  customerProfiles: CustomerProfile[];
  providerProfiles: ProviderProfile[];
  chargingStations: ChargingStation[];
  incidents: Incident[];
  notifications: NotificationItem[];
  activityLogs: IncidentEvent[];
}
