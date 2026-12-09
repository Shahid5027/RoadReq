"use client";

import React, { useState } from "react";
import { Sliders } from "lucide-react";

export interface OverviewMetrics {
  totalProviders: number;
  approvedProviders: number;
  pendingApprovals: number;
  onlineProviders: number;
  chargingStationsCount: number;
  availableStationsCount: number;
  registeredCustomers: number;
  totalIncidents: number;
  activeIncidents: number;
  totalDispatches: number;
  roadresqDispatches: number;
  chargehopDispatches: number;
  completedDispatches: number;
  cancelledIncidents: number;
  rejectedOrExpiredOffers: number;
  noProviderCount: number;
  openDisputesCount: number;
  totalRevenueInr: number;
}

export interface ServiceAnalytic {
  serviceId: string;
  division: string;
  name: string;
  count: number;
  completedCount: number;
}

export function AdminMetricsPanel({
  metrics,
  priorityWindowMs,
  analytics,
  onConfigSaved,
}: {
  metrics: OverviewMetrics;
  priorityWindowMs: number;
  analytics: ServiceAnalytic[];
  onConfigSaved: () => Promise<void>;
}) {
  const [windowSec, setWindowSec] = useState(String(Math.round(priorityWindowMs / 1000)));
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  async function saveWindow(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setSavedMsg(null);
    try {
      const res = await fetch("/api/admin/overview", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          priorityWindowMs: Math.max(2000, Math.min(60000, Number(windowSec) * 1000)),
        }),
      });
      if (res.ok) setSavedMsg("Saved");
      await onConfigSaved();
    } finally {
      setSaving(false);
    }
  }

  const cards = [
    { label: "Active Incidents", value: metrics.activeIncidents },
    { label: "ROADRESQ Jobs", value: metrics.roadresqDispatches },
    { label: "CHARGEHOP Jobs", value: metrics.chargehopDispatches },
    { label: "Online Providers", value: `${metrics.onlineProviders}/${metrics.approvedProviders}` },
    { label: "Stations Available", value: `${metrics.availableStationsCount}/${metrics.chargingStationsCount}` },
    { label: "Offer Declines/Timeouts", value: metrics.rejectedOrExpiredOffers },
    { label: "Cancellations", value: metrics.cancelledIncidents },
    { label: "Open Disputes", value: metrics.openDisputesCount },
    { label: "Revenue Settled", value: `₹${metrics.totalRevenueInr}` },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {cards.map((c) => (
          <div key={c.label} className="rounded-md border border-slate-200 bg-white p-3.5 text-xs">
            <p className="text-slate-500">{c.label}</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-950">{c.value}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <form
          onSubmit={saveWindow}
          className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-white p-4 text-xs"
        >
          <div className="flex items-center gap-2">
            <Sliders className="h-4 w-4 text-amber-600" />
            <div>
              <p className="font-bold text-slate-900">Dispatch Priority Window</p>
              <p className="text-slate-500">Exclusive offer duration per ranked responder (2–60s)</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="number"
              min={2}
              max={60}
              value={windowSec}
              onChange={(e) => setWindowSec(e.target.value)}
              className="w-16 rounded border border-slate-300 px-2 py-1 font-mono"
            />
            <span className="text-slate-500">sec</span>
            <button
              type="submit"
              disabled={saving}
              className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
            >
              Update
            </button>
            {savedMsg && <span className="font-semibold text-emerald-700">{savedMsg}</span>}
          </div>
        </form>

        <div className="rounded-md border border-slate-200 bg-white p-4 text-xs">
          <p className="font-bold text-slate-900">Service Volume Analytics</p>
          {analytics.length === 0 ? (
            <p className="mt-2 text-slate-500">No dispatches recorded yet.</p>
          ) : (
            <div className="mt-2 space-y-1.5">
              {analytics.map((a) => (
                <div key={a.serviceId} className="flex items-center justify-between">
                  <span className="text-slate-700">
                    <span className={a.division === "CHARGEHOP" ? "text-cyan-700 font-bold" : "text-amber-700 font-bold"}>
                      [{a.division}]
                    </span>{" "}
                    {a.name}
                  </span>
                  <span className="font-mono text-slate-900">
                    {a.count} total · {a.completedCount} done
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
