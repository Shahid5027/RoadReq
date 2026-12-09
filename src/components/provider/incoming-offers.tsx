"use client";

import React, { useState } from "react";
import { CheckCircle2, Clock, XCircle } from "lucide-react";
import { getServiceName } from "@/lib/services";
import { Incident, ServiceDispatch } from "@/types/incidents";

const QUICK_DECLINES = ["Too far", "Busy on job", "Missing part/rig"];

export function IncomingOffers({
  offers,
  nowMs,
  onRefresh,
}: {
  offers: Array<{ incident: Incident; dispatch: ServiceDispatch }>;
  nowMs: number;
  onRefresh: () => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function respond(
    incidentId: string,
    dispatchId: string,
    action: "accept" | "reject",
    overrideReason?: string
  ) {
    setBusyId(dispatchId);
    setError(null);
    try {
      const res = await fetch(
        `/api/incidents/${incidentId}/dispatches/${dispatchId}/respond`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action,
            reason: action === "reject" ? overrideReason || reasons[dispatchId] : undefined,
          }),
        }
      );
      const data = await res.json();
      if (!res.ok) setError(data.error || "Could not respond to offer");
      await onRefresh();
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
          Incoming Priority Offers ({offers.length})
        </h2>
        {error && <span className="text-xs font-medium text-rose-700">{error}</span>}
      </div>

      {offers.length === 0 ? (
        <div className="rounded border border-slate-200 bg-white p-5 text-xs text-slate-500">
          No active priority offers right now. Stay online to receive dispatches.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {offers.map(({ incident, dispatch }) => {
            const myOffer = dispatch.offers[0];
            const secLeft = myOffer?.windowEndsAt
              ? Math.max(0, Math.ceil((Date.parse(myOffer.windowEndsAt) - nowMs) / 1000))
              : 0;
            const pct = Math.min(
              100,
              Math.round((secLeft / Math.max(1, dispatch.priorityWindowMs / 1000)) * 100)
            );

            return (
              <div
                key={dispatch.id}
                className="space-y-3 rounded border-2 border-amber-500 bg-white p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-bold text-amber-700">
                      {dispatch.division} · {incident.urgency} PRIORITY
                    </span>
                    <h3 className="text-base font-bold text-slate-950">
                      {getServiceName(dispatch.serviceId)}
                    </h3>
                    <p className="text-slate-600">{incident.title}</p>
                  </div>
                  <div
                    className={
                      "flex items-center gap-1 rounded bg-amber-600 px-2.5 py-1 font-mono " +
                      "text-xs font-bold tabular-nums text-white"
                    }
                  >
                    <Clock className="h-3.5 w-3.5" /> {secLeft}s
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded bg-amber-100">
                  <div
                    className="h-full bg-amber-600 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div className="grid grid-cols-3 gap-2 rounded border border-slate-200 bg-slate-50 p-2 font-mono text-[11px]">
                  <div>Dist: {myOffer?.distanceKm ?? "-"} km</div>
                  <div className="text-center">ETA: {myOffer?.etaMinutes ?? "-"}m</div>
                  <div className="text-right font-bold">Est: ₹{dispatch.fare.totalInr}</div>
                </div>

                <p className="text-[11px] text-slate-600">
                  Vehicle: {incident.vehicle.makeModel} ({incident.vehicle.vehicleClass},{" "}
                  {incident.vehicle.fuelType}
                  {incident.vehicle.evConnector !== "NONE"
                    ? ` · ${incident.vehicle.evConnector}`
                    : ""}
                  ) · {incident.location.areaName}
                </p>

                <button
                  type="button"
                  disabled={busyId === dispatch.id || secLeft === 0}
                  onClick={() => void respond(incident.id, dispatch.id, "accept")}
                  className={
                    "flex min-h-[48px] w-full items-center justify-center gap-2 rounded " +
                    "bg-emerald-600 px-4 py-2.5 text-xs font-bold uppercase tracking-wide " +
                    "text-white hover:bg-emerald-700 disabled:opacity-50"
                  }
                >
                  <CheckCircle2 className="h-4 w-4" /> Accept Dispatch
                </button>

                <div className="flex flex-wrap items-center gap-1.5">
                  {QUICK_DECLINES.map((q) => (
                    <button
                      key={q}
                      type="button"
                      disabled={busyId === dispatch.id}
                      onClick={() => void respond(incident.id, dispatch.id, "reject", q)}
                      className={
                        "rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] " +
                        "font-medium text-slate-700 hover:bg-rose-50 hover:text-rose-700"
                      }
                    >
                      {q}
                    </button>
                  ))}
                  <div className="flex flex-1 gap-1.5">
                    <input
                      type="text"
                      value={reasons[dispatch.id] || ""}
                      onChange={(e) =>
                        setReasons((prev) => ({ ...prev, [dispatch.id]: e.target.value }))
                      }
                      placeholder="Other reason"
                      className="min-w-[100px] flex-1 rounded border border-slate-300 px-2 py-1 text-[11px]"
                    />
                    <button
                      type="button"
                      disabled={busyId === dispatch.id}
                      onClick={() => void respond(incident.id, dispatch.id, "reject")}
                      className={
                        "inline-flex items-center gap-1 rounded border border-rose-300 " +
                        "px-2.5 py-1 font-semibold text-rose-700 hover:bg-rose-50"
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" /> Decline
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
