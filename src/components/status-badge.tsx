import React from "react";
import { LIFECYCLE_LABELS } from "@/lib/state-machine";
import { IncidentLifecycleStatus } from "@/types/incidents";

const STATUS_STYLES: Record<IncidentLifecycleStatus, string> = {
  CREATED: "bg-slate-100 text-slate-700 border-slate-300",
  MATCHING: "bg-amber-50 text-amber-800 border-amber-300",
  OFFERED: "bg-amber-100 text-amber-900 border-amber-400",
  ACCEPTED: "bg-emerald-50 text-emerald-800 border-emerald-300",
  PROVIDER_EN_ROUTE: "bg-cyan-50 text-cyan-900 border-cyan-300",
  ARRIVED: "bg-sky-50 text-sky-900 border-sky-300",
  IN_PROGRESS: "bg-indigo-50 text-indigo-900 border-indigo-300",
  COMPLETED: "bg-emerald-100 text-emerald-900 border-emerald-400",
  CUSTOMER_CANCELLED: "bg-slate-100 text-slate-600 border-slate-300",
  PROVIDER_CANCELLED: "bg-amber-50 text-amber-900 border-amber-300",
  NO_PROVIDER_AVAILABLE: "bg-rose-50 text-rose-800 border-rose-300",
  FAILED: "bg-rose-100 text-rose-900 border-rose-400",
};

const DOT_STYLES: Record<IncidentLifecycleStatus, string> = {
  CREATED: "bg-slate-500",
  MATCHING: "bg-amber-500",
  OFFERED: "bg-amber-600 animate-pulse",
  ACCEPTED: "bg-emerald-600",
  PROVIDER_EN_ROUTE: "bg-cyan-600 animate-pulse",
  ARRIVED: "bg-sky-600",
  IN_PROGRESS: "bg-indigo-600 animate-pulse",
  COMPLETED: "bg-emerald-700",
  CUSTOMER_CANCELLED: "bg-slate-400",
  PROVIDER_CANCELLED: "bg-amber-600",
  NO_PROVIDER_AVAILABLE: "bg-rose-600",
  FAILED: "bg-rose-700",
};

export function StatusBadge({ status }: { status: IncidentLifecycleStatus }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 whitespace-nowrap rounded border px-2 py-0.5 " +
        `text-[11px] font-semibold tracking-tight ${STATUS_STYLES[status]}`
      }
    >
      <span className={`h-1.5 w-1.5 rounded-full ${DOT_STYLES[status]}`} />
      {LIFECYCLE_LABELS[status]}
    </span>
  );
}
