"use client";

import React, { useState } from "react";
import { Crosshair, Navigation, Unlock } from "lucide-react";
import { DispatchConsultation } from "@/components/dispatch-consultation";
import { DispatchQuotePanel } from "@/components/dispatch-quote-panel";
import { IncidentTimeline } from "@/components/incident-timeline";
import { InteractiveMap } from "@/components/interactive-map";
import { StatusBadge } from "@/components/status-badge";
import { getServiceName } from "@/lib/services";
import { Incident, ServiceDispatch } from "@/types/incidents";

type PanelTab = "comms" | "quote" | "timeline";

export function ActiveDispatchCard({
  incident,
  dispatch,
  onRefresh,
}: {
  incident: Incident;
  dispatch: ServiceDispatch;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [releaseReason, setReleaseReason] = useState("");
  const [panelTab, setPanelTab] = useState<PanelTab>("comms");

  async function updateStatus(action: string, extra: Record<string, unknown> = {}) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/incidents/${incident.id}/dispatches/${dispatch.id}/status`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action, ...extra }),
        }
      );
      const data = await res.json();
      if (!res.ok) setError(data.error || "Action failed");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  function handleShareGps() {
    if (!navigator.geolocation) {
      setError("Geolocation unsupported in this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        void updateStatus("update_location", {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        });
      },
      () => setError("GPS permission denied.")
    );
  }

  const nextAction: { action: string; label: string } | null =
    dispatch.status === "ACCEPTED"
      ? { action: "en_route", label: "Start En Route" }
      : dispatch.status === "PROVIDER_EN_ROUTE"
        ? { action: "arrived", label: "Mark Arrived" }
        : dispatch.status === "ARRIVED"
          ? { action: "start", label: "Begin Service" }
          : dispatch.status === "IN_PROGRESS"
            ? { action: "complete", label: "Complete Service" }
            : null;

  return (
    <div className="space-y-4 rounded border border-slate-200 bg-white p-4 text-xs">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 pb-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono font-bold text-slate-500">{incident.referenceCode}</span>
            <StatusBadge status={dispatch.status} />
            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold">
              ETA {dispatch.etaMinutes ?? "-"}m
            </span>
          </div>
          <h3 className="mt-1 text-base font-bold text-slate-950">
            {getServiceName(dispatch.serviceId)} — {incident.title}
          </h3>
          <p className="text-slate-600">
            {incident.customerName} · {incident.customerPhone} · {incident.location.address}
          </p>
          <p className="mt-0.5 font-mono text-[11px] text-slate-500">
            {incident.vehicle.makeModel} · {incident.vehicle.plateNumber} ·{" "}
            {incident.vehicle.fuelType}
            {incident.vehicle.evConnector !== "NONE" ? ` (${incident.vehicle.evConnector})` : ""}
          </p>
        </div>

        <a
          href={`https://www.openstreetmap.org/directions?to=${incident.location.lat},${incident.location.lng}`}
          target="_blank"
          rel="noreferrer"
          className={
            "inline-flex min-h-[40px] items-center gap-1.5 rounded border border-slate-300 " +
            "px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-50"
          }
        >
          <Navigation className="h-3.5 w-3.5 text-amber-600" /> Navigate
        </a>
      </div>

      {error && (
        <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-800">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-3 lg:col-span-6">
          <div className="flex flex-wrap items-center gap-2">
            {nextAction && (
              <button
                type="button"
                disabled={busy}
                onClick={() => void updateStatus(nextAction.action)}
                className={
                  "min-h-[44px] flex-1 rounded bg-slate-950 px-4 py-2 font-bold uppercase " +
                  "tracking-wide text-white hover:bg-slate-800 disabled:opacity-50"
                }
              >
                {nextAction.label}
              </button>
            )}
            {dispatch.status === "PROVIDER_EN_ROUTE" && (
              <button
                type="button"
                disabled={busy}
                onClick={handleShareGps}
                className={
                  "inline-flex min-h-[44px] items-center gap-1.5 rounded border border-cyan-300 " +
                  "bg-cyan-50 px-3 py-2 font-semibold text-cyan-900"
                }
              >
                <Crosshair className="h-3.5 w-3.5" /> Ping GPS
              </button>
            )}
          </div>

          <InteractiveMap
            centerLat={incident.location.lat}
            centerLng={incident.location.lng}
            primaryLabel="Customer Vehicle"
            providers={
              dispatch.providerLiveLocation
                ? [
                    {
                      id: dispatch.assignedProviderId || "self",
                      label: "Your Unit",
                      lat: dispatch.providerLiveLocation.lat,
                      lng: dispatch.providerLiveLocation.lng,
                      isAssigned: true,
                    },
                  ]
                : []
            }
            heightClass="h-52"
          />

          {!["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(dispatch.status) && (
            <div className="flex items-center gap-2 border-t border-slate-100 pt-2">
              <input
                type="text"
                value={releaseReason}
                onChange={(e) => setReleaseReason(e.target.value)}
                placeholder="Release reason if unable to complete"
                className="min-h-[38px] flex-1 rounded border border-slate-300 px-2.5 py-1"
              />
              <button
                type="button"
                disabled={busy}
                onClick={() =>
                  void updateStatus("release", {
                    reason: releaseReason.trim() || "Provider unavailable",
                  })
                }
                className="inline-flex min-h-[38px] items-center gap-1 rounded border border-rose-300 px-3 py-1 font-semibold text-rose-700"
              >
                <Unlock className="h-3.5 w-3.5" /> Release
              </button>
            </div>
          )}
        </div>

        <div className="space-y-3 lg:col-span-6">
          <div className="grid grid-cols-3 gap-1 rounded border border-slate-200 bg-slate-100 p-1">
            {[
              { id: "comms", label: "Comms" },
              { id: "quote", label: "Quotation" },
              { id: "timeline", label: "Timeline" },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setPanelTab(t.id as PanelTab)}
                className={`min-h-[34px] rounded text-xs font-semibold ${
                  panelTab === t.id ? "bg-white text-slate-950 shadow-xs" : "text-slate-600"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {panelTab === "comms" && (
            <DispatchConsultation
              incidentId={incident.id}
              dispatch={dispatch}
              role="provider"
              counterpartyName={incident.customerName}
              onRefresh={onRefresh}
            />
          )}
          {panelTab === "quote" && (
            <DispatchQuotePanel
              incidentId={incident.id}
              dispatch={dispatch}
              role="provider"
              onRefresh={onRefresh}
            />
          )}
          {panelTab === "timeline" && (
            <IncidentTimeline status={dispatch.status} events={dispatch.eventHistory} />
          )}
        </div>
      </div>
    </div>
  );
}
