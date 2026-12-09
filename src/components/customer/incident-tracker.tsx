"use client";

import React, { useState } from "react";
import { Ban, RefreshCw, ShieldAlert } from "lucide-react";
import { IncidentSettlement } from "@/components/customer/incident-settlement";
import { DispatchConsultation } from "@/components/dispatch-consultation";
import { DispatchQuotePanel } from "@/components/dispatch-quote-panel";
import { IncidentTimeline } from "@/components/incident-timeline";
import { InteractiveMap } from "@/components/interactive-map";
import { StatusBadge } from "@/components/status-badge";
import { getServiceName } from "@/lib/services";
import { Incident } from "@/types/incidents";

export function IncidentTracker({
  incident,
  nowMs,
  onRefresh,
}: {
  incident: Incident;
  nowMs: number;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState("");

  const liveProviders = incident.dispatches
    .filter((d) => d.assignedProviderId && d.providerLiveLocation)
    .map((d) => ({
      id: d.assignedProviderId!,
      label: d.assignedBusinessName || "Responder",
      sublabel: `${getServiceName(d.serviceId)} · ETA ${d.etaMinutes ?? "-"}m`,
      lat: d.providerLiveLocation!.lat,
      lng: d.providerLiveLocation!.lng,
      isAssigned: true,
    }));

  async function handleCancelIncident() {
    setBusy(true);
    setError(null);
    try {
      const hasInProgress = incident.dispatches.some((d) => d.status === "IN_PROGRESS");
      const res = await fetch(`/api/incidents/${incident.id}/cancel`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          reason: cancelReason.trim() || "Cancelled by customer",
          confirmInProgress: hasInProgress,
        }),
      });
      const data = await res.json();
      if (!res.ok) setError(data.error || "Cancellation failed");
      setShowCancelConfirm(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleRequeue(dispatchId: string) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/incidents/${incident.id}/dispatches/${dispatchId}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "requeue" }),
        }
      );
      const data = await res.json();
      if (!res.ok) setError(data.error || "Retry failed");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  const canCancel = !["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(incident.status);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded border border-slate-200 bg-white p-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-bold text-slate-500">
              {incident.referenceCode}
            </span>
            <StatusBadge status={incident.status} />
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-slate-700">
              {incident.urgency}
            </span>
          </div>
          <h3 className="mt-1.5 text-base font-bold text-slate-950">{incident.title}</h3>
          <p className="text-xs text-slate-600">
            {incident.vehicle.makeModel} ({incident.vehicle.plateNumber}) · {incident.location.address}
          </p>
        </div>

        {canCancel && !showCancelConfirm && (
          <button
            type="button"
            onClick={() => setShowCancelConfirm(true)}
            className={
              "inline-flex min-h-[38px] items-center gap-1 rounded border border-rose-300 " +
              "bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100"
            }
          >
            <Ban className="h-3.5 w-3.5" /> Cancel Incident
          </button>
        )}
      </div>

      {showCancelConfirm && (
        <div className="flex flex-wrap items-center gap-2 rounded border border-rose-300 bg-rose-50 p-3 text-xs">
          <ShieldAlert className="h-4 w-4 shrink-0 text-rose-700" />
          <input
            type="text"
            value={cancelReason}
            onChange={(e) => setCancelReason(e.target.value)}
            placeholder="Cancellation reason (optional)"
            className="min-h-[36px] flex-1 rounded border border-rose-200 bg-white px-2.5 py-1"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleCancelIncident()}
            className="min-h-[36px] rounded bg-rose-700 px-3 py-1 font-bold text-white"
          >
            Confirm Cancel
          </button>
          <button
            type="button"
            onClick={() => setShowCancelConfirm(false)}
            className="min-h-[36px] rounded border border-slate-300 bg-white px-3 py-1 font-semibold"
          >
            Keep
          </button>
        </div>
      )}

      {error && (
        <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 lg:col-span-7">
          <InteractiveMap
            centerLat={incident.location.lat}
            centerLng={incident.location.lng}
            primaryLabel="Your Vehicle"
            providers={liveProviders}
            heightClass="h-60 sm:h-64"
          />

          <div className="space-y-3">
            {incident.dispatches.map((d) => {
              const activeOffer = d.offers.find((o) => o.status === "OFFERED");
              const secLeft = activeOffer?.windowEndsAt
                ? Math.max(0, Math.ceil((Date.parse(activeOffer.windowEndsAt) - nowMs) / 1000))
                : 0;
              const pct = Math.min(100, Math.round((secLeft / (d.priorityWindowMs / 1000)) * 100));

              const cycleSecLeft = d.matchingDeadlineAt
                ? Math.max(0, Math.ceil((Date.parse(d.matchingDeadlineAt) - nowMs) / 1000))
                : 0;
              const cycleMin = Math.floor(cycleSecLeft / 60);
              const cycleRemSec = cycleSecLeft % 60;

              return (
                <div key={d.id} className="space-y-3 rounded border border-slate-200 bg-white p-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-2">
                    <div>
                      <span
                        className={`font-mono text-[10px] font-bold ${
                          d.division === "CHARGEHOP" ? "text-cyan-700" : "text-amber-700"
                        }`}
                      >
                        {d.division}
                      </span>
                      <h4 className="text-sm font-bold text-slate-950">
                        {getServiceName(d.serviceId)}
                      </h4>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>

                  {d.status === "OFFERED" && activeOffer && (
                    <div className="space-y-1.5 rounded border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
                      <div className="flex items-center justify-between gap-2">
                        <span>
                          Cycle #{d.cycleCount ?? 1} · Offering to{" "}
                          <strong>{activeOffer.businessName}</strong> (Rank #{activeOffer.rank} ·{" "}
                          {activeOffer.distanceKm} km)
                        </span>
                        <span className="shrink-0 font-mono font-bold tabular-nums">
                          {secLeft}s · {cycleMin}m {cycleRemSec}s cycle
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded bg-amber-200">
                        <div
                          className="h-full bg-amber-600 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {(d.status === "NO_PROVIDER_AVAILABLE" || d.status === "PROVIDER_CANCELLED") && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleRequeue(d.id)}
                      className={
                        "inline-flex min-h-[40px] items-center gap-1.5 rounded bg-slate-950 " +
                        "px-3 py-1.5 text-xs font-semibold text-white"
                      }
                    >
                      <RefreshCw className="h-3.5 w-3.5" /> Retry 5m Dispatch Cycle
                    </button>
                  )}

                  {d.assignedProviderId && (
                    <div className="space-y-3">
                      <div
                        className={
                          "flex flex-wrap items-center justify-between gap-2 rounded border " +
                          "border-emerald-200 bg-emerald-50 p-3 text-xs"
                        }
                      >
                        <div>
                          <p className="font-bold text-emerald-950">{d.assignedBusinessName}</p>
                          <p className="text-emerald-800">
                            {d.assignedProviderName} · {d.assignedProviderPhone}
                          </p>
                        </div>
                        <div className="rounded bg-white px-2.5 py-1 font-mono font-bold text-emerald-900">
                          ETA {d.etaMinutes ?? "-"}m
                        </div>
                      </div>
                      <DispatchQuotePanel
                        incidentId={incident.id}
                        dispatch={d}
                        role="customer"
                        onRefresh={onRefresh}
                      />
                      <DispatchConsultation
                        incidentId={incident.id}
                        dispatch={d}
                        role="customer"
                        counterpartyName={d.assignedBusinessName || "Responder"}
                        onRefresh={onRefresh}
                      />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <IncidentSettlement incident={incident} onRefresh={onRefresh} />
        </div>

        <div className="lg:sticky lg:top-16 lg:col-span-5">
          <IncidentTimeline status={incident.status} events={incident.eventHistory} />
        </div>
      </div>
    </div>
  );
}
