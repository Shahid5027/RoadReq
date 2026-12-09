import { IncidentLifecycleStatus, ServiceDispatch } from "@/types/incidents";

export const ALLOWED_LIFECYCLE_TRANSITIONS: Record<
  IncidentLifecycleStatus,
  IncidentLifecycleStatus[]
> = {
  CREATED: [
    "MATCHING",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  MATCHING: [
    "OFFERED",
    "NO_PROVIDER_AVAILABLE",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  OFFERED: [
    "MATCHING",
    "OFFERED",
    "ACCEPTED",
    "NO_PROVIDER_AVAILABLE",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  ACCEPTED: [
    "PROVIDER_EN_ROUTE",
    "ARRIVED",
    "IN_PROGRESS",
    "PROVIDER_CANCELLED",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  PROVIDER_EN_ROUTE: [
    "ARRIVED",
    "IN_PROGRESS",
    "PROVIDER_CANCELLED",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  ARRIVED: [
    "IN_PROGRESS",
    "PROVIDER_CANCELLED",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  IN_PROGRESS: [
    "COMPLETED",
    "PROVIDER_CANCELLED",
    "CUSTOMER_CANCELLED",
    "FAILED",
  ],
  COMPLETED: [],
  CUSTOMER_CANCELLED: [],
  PROVIDER_CANCELLED: [
    "MATCHING",
    "OFFERED",
    "NO_PROVIDER_AVAILABLE",
    "CUSTOMER_CANCELLED",
  ],
  NO_PROVIDER_AVAILABLE: [
    "MATCHING",
    "OFFERED",
    "CUSTOMER_CANCELLED",
  ],
  FAILED: [
    "MATCHING",
    "CUSTOMER_CANCELLED",
  ],
};

export function canTransitionLifecycle(
  from: IncidentLifecycleStatus,
  to: IncidentLifecycleStatus
): boolean {
  return ALLOWED_LIFECYCLE_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertValidLifecycleTransition(
  from: IncidentLifecycleStatus,
  to: IncidentLifecycleStatus
): void {
  if (!canTransitionLifecycle(from, to)) {
    throw new Error(`Invalid lifecycle transition from ${from} to ${to}`);
  }
}

export const LIFECYCLE_LABELS: Record<IncidentLifecycleStatus, string> = {
  CREATED: "Created",
  MATCHING: "Matching Providers",
  OFFERED: "Offer Sent",
  ACCEPTED: "Provider Assigned",
  PROVIDER_EN_ROUTE: "En Route",
  ARRIVED: "Arrived On Site",
  IN_PROGRESS: "Service In Progress",
  COMPLETED: "Completed",
  CUSTOMER_CANCELLED: "Cancelled by Customer",
  PROVIDER_CANCELLED: "Released by Provider",
  NO_PROVIDER_AVAILABLE: "No Provider Available",
  FAILED: "Failed",
};

export const TERMINAL_STATUSES: IncidentLifecycleStatus[] = [
  "COMPLETED",
  "CUSTOMER_CANCELLED",
  "FAILED",
];

export function deriveIncidentStatus(
  dispatches: ServiceDispatch[]
): IncidentLifecycleStatus {
  if (dispatches.length === 0) return "CREATED";
  const statuses = dispatches.map((d) => d.status);

  if (statuses.every((s) => s === "COMPLETED")) return "COMPLETED";
  if (statuses.every((s) => s === "CUSTOMER_CANCELLED")) {
    return "CUSTOMER_CANCELLED";
  }
  if (statuses.every((s) => s === "NO_PROVIDER_AVAILABLE")) {
    return "NO_PROVIDER_AVAILABLE";
  }
  if (statuses.every((s) => s === "FAILED")) return "FAILED";

  const activeOrder: IncidentLifecycleStatus[] = [
    "IN_PROGRESS",
    "ARRIVED",
    "PROVIDER_EN_ROUTE",
    "ACCEPTED",
    "OFFERED",
    "MATCHING",
    "PROVIDER_CANCELLED",
    "CREATED",
  ];
  for (const candidate of activeOrder) {
    if (statuses.includes(candidate)) return candidate;
  }
  return "COMPLETED";
}
