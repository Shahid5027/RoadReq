"use client";

import React, { useMemo, useState } from "react";
import { RefreshCw, ShieldAlert } from "lucide-react";
import { StatusBadge } from "@/components/status-badge";
import { getServiceName } from "@/lib/services";
import { Incident } from "@/types/incidents";

type MonitorFilter = "ALL" | "ACTIVE" | "DISPUTES" | "NO_PROVIDER" | "CANCELLED";

export function IncidentMonitor({
  incidents,
  onRefresh,
}: {
  incidents: Incident[];
  onRefresh: () => Promise<void>;
}) {
  const [filter, setFilter] = useState<MonitorFilter>("ALL");
  const [resolutionNotes, setResolutionNotes] = useState<Record<string, string>>({});

  const filtered = useMemo(() => {
    return incidents.filter((inc) => {
      if (filter === "ACTIVE") {
        return !["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(inc.status);
      }
      if (filter === "DISPUTES") return Boolean(inc.dispute);
      if (filter === "NO_PROVIDER") {
        return inc.dispatches.some((d) => d.status === "NO_PROVIDER_AVAILABLE");
      }
      if (filter === "CANCELLED") {
        return inc.status === "CUSTOMER_CANCELLED" || inc.status === "PROVIDER_CANCELLED";
      }
      return true;
    });
  }, [incidents, filter]);

  async function handleRequeue(incidentId: string, dispatchId: string) {
    await fetch(`/api/incidents/${incidentId}/dispatches/${dispatchId}/status`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "requeue" }),
    });
    await onRefresh();
  }

  async function resolveDispute(
    incidentId: string,
    status: "UNDER_REVIEW" | "RESOLVED" | "DISMISSED"
  ) {
    await fetch(`/api/incidents/${incidentId}/dispute`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        status,
        resolutionNote: resolutionNotes[incidentId]?.trim() || `Marked ${status} by Admin`,
      }),
    });
    await onRefresh();
  }

  return (
    <div className="space-y-4 text-xs">
      <div className="no-scrollbar flex gap-1.5 overflow-x-auto rounded border border-slate-200 bg-white p-2">
        {(
          [
            { id: "ALL", label: "All Incidents" },
            { id: "ACTIVE", label: "Active" },
            { id: "DISPUTES", label: "Disputes" },
            { id: "NO_PROVIDER", label: "No Provider" },
            { id: "CANCELLED", label: "Cancelled" },
          ] as Array<{ id: MonitorFilter; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setFilter(item.id)}
            className={`min-h-[34px] shrink-0 rounded px-3 py-1 font-semibold ${
              filter === item.id ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded border border-slate-200 bg-white p-6 text-slate-500">
          No incidents match this filter.
        </div>
      ) : (
        filtered.map((inc) => (
          <div key={inc.id} className="space-y-3 rounded border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-slate-500">{inc.referenceCode}</span>
                  <StatusBadge status={inc.status} />
                  <span className="font-mono text-[10px] font-bold text-slate-700">
                    {inc.urgency}
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-950">{inc.title}</p>
                <p className="text-slate-600">
                  Motorist: {inc.customerName} ({inc.customerPhone}) · {inc.location.areaName}
                </p>
              </div>
              <div className="text-right font-mono">
                <p className="font-bold text-slate-950">₹{inc.payment.amountInr}</p>
                <p className="text-[10px] text-slate-500">{inc.payment.status}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {inc.dispatches.map((d) => (
                <div key={d.id} className="space-y-1.5 rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">
                      [{d.division}] {getServiceName(d.serviceId)}
                    </span>
                    <StatusBadge status={d.status} />
                  </div>
                  <p className="text-[11px] text-slate-600">
                    Assigned: {d.assignedBusinessName || "Unassigned"} · Offers: {d.offers.length} ·
                    Excluded: {d.rejectedProviderIds.length}
                  </p>
                  {d.cancellationReason && (
                    <p className="text-[11px] text-rose-700">Cancel note: {d.cancellationReason}</p>
                  )}
                  {(d.status === "NO_PROVIDER_AVAILABLE" || d.status === "PROVIDER_CANCELLED") && (
                    <button
                      type="button"
                      onClick={() => void handleRequeue(inc.id, d.id)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded bg-slate-950 px-2.5 py-1 font-semibold text-white"
                    >
                      <RefreshCw className="h-3 w-3" /> Requeue Dispatch
                    </button>
                  )}
                </div>
              ))}
            </div>

            {inc.dispute && (
              <div className="space-y-2 rounded border border-amber-300 bg-amber-50 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 font-bold text-amber-950">
                    <ShieldAlert className="h-3.5 w-3.5" /> Dispute ({inc.dispute.status}):{" "}
                    {inc.dispute.reason}
                  </span>
                  <span className="text-[11px] text-amber-800">
                    Opened by {inc.dispute.openedByName} ({inc.dispute.openedByRole})
                  </span>
                </div>
                <p className="text-amber-900">{inc.dispute.description}</p>
                {["OPEN", "UNDER_REVIEW"].includes(inc.dispute.status) && (
                  <div className="flex flex-wrap gap-2">
                    <input
                      type="text"
                      value={resolutionNotes[inc.id] || ""}
                      onChange={(e) =>
                        setResolutionNotes((prev) => ({ ...prev, [inc.id]: e.target.value }))
                      }
                      placeholder="Resolution note..."
                      className="min-h-[36px] flex-1 rounded border border-amber-300 bg-white px-2 py-1"
                    />
                    <button
                      type="button"
                      onClick={() => void resolveDispute(inc.id, "RESOLVED")}
                      className="min-h-[36px] rounded bg-emerald-700 px-3 py-1 font-semibold text-white"
                    >
                      Resolve
                    </button>
                    <button
                      type="button"
                      onClick={() => void resolveDispute(inc.id, "DISMISSED")}
                      className="min-h-[36px] rounded border border-slate-400 bg-white px-3 py-1 font-semibold"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        ))
      )}
    </div>
  );
}
