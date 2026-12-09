"use client";

import React, { useMemo, useState } from "react";
import { Ban, CheckCircle2, Search, XCircle } from "lucide-react";
import { PROVIDER_TYPE_LABELS } from "@/lib/services";
import { ChargingStation, ProviderProfile } from "@/types/providers";

type ProviderFilter = "ALL" | "PENDING" | "APPROVED" | "SUSPENDED";

export function ProviderManagement({
  providers,
  stations,
  onUpdate,
}: {
  providers: ProviderProfile[];
  stations: ChargingStation[];
  onUpdate: () => Promise<void>;
}) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<ProviderFilter>("ALL");

  const filteredProviders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return providers
      .filter((p) => {
        if (filter === "PENDING") return p.approvalStatus === "PENDING";
        if (filter === "APPROVED") return p.approvalStatus === "APPROVED" && !p.isSuspended;
        if (filter === "SUSPENDED") return p.isSuspended;
        return true;
      })
      .filter((p) =>
        !q
          ? true
          : p.businessName.toLowerCase().includes(q) ||
            p.fullName.toLowerCase().includes(q) ||
            p.location.areaName.toLowerCase().includes(q)
      );
  }, [providers, query, filter]);

  async function updateProvider(
    providerId: string,
    payload: { approvalStatus?: "APPROVED" | "REJECTED"; isSuspended?: boolean }
  ) {
    await fetch(`/api/providers/${providerId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    await onUpdate();
  }

  return (
    <div className="space-y-5 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-slate-200 bg-white p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter by business name, responder, or area..."
            className="min-h-[36px] w-full rounded border border-slate-300 py-1 pl-8 pr-3"
          />
        </div>
        <div className="flex flex-wrap gap-1">
          {(["ALL", "PENDING", "APPROVED", "SUSPENDED"] as ProviderFilter[]).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`min-h-[34px] rounded px-2.5 py-1 font-mono text-[11px] font-semibold ${
                filter === f ? "bg-slate-950 text-white" : "border border-slate-200 text-slate-600"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-950">
          Service &amp; EV Providers ({filteredProviders.length})
        </h3>
        {filteredProviders.length === 0 ? (
          <div className="rounded border border-slate-200 bg-white p-5 text-slate-500">
            No providers match this filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {filteredProviders.map((p) => (
              <div key={p.id} className="space-y-2 rounded border border-slate-200 bg-white p-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-slate-950">{p.businessName}</p>
                    <p className="text-slate-600">
                      {p.fullName} · {p.phone} · {p.location.areaName}
                    </p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      p.approvalStatus === "APPROVED"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : p.approvalStatus === "PENDING"
                          ? "border-amber-300 bg-amber-50 text-amber-800"
                          : "border-rose-300 bg-rose-50 text-rose-800"
                    }`}
                  >
                    {p.approvalStatus}
                  </span>
                </div>

                <p className="text-[11px] text-slate-600">
                  Roles: {p.providerTypes.map((t) => PROVIDER_TYPE_LABELS[t]).join(", ")}
                </p>
                <p className="font-mono text-[11px] text-slate-500">
                  Radius: {p.serviceRadiusKm} km · Online: {p.isOnline ? "YES" : "NO"} · Jobs:{" "}
                  {p.completedJobsCount} · Suspended: {p.isSuspended ? "YES" : "NO"}
                </p>

                <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-2">
                  {p.approvalStatus !== "APPROVED" && (
                    <button
                      type="button"
                      onClick={() => void updateProvider(p.id, { approvalStatus: "APPROVED" })}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded bg-emerald-600 px-3 py-1 font-semibold text-white"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </button>
                  )}
                  {p.approvalStatus === "PENDING" && (
                    <button
                      type="button"
                      onClick={() => void updateProvider(p.id, { approvalStatus: "REJECTED" })}
                      className={
                        "inline-flex min-h-[34px] items-center gap-1 rounded border border-rose-300 " +
                        "px-3 py-1 font-semibold text-rose-700"
                      }
                    >
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void updateProvider(p.id, { isSuspended: !p.isSuspended })}
                    className={
                      "inline-flex min-h-[34px] items-center gap-1 rounded border border-slate-300 " +
                      "px-3 py-1 font-semibold text-slate-700"
                    }
                  >
                    <Ban className="h-3.5 w-3.5" />
                    {p.isSuspended ? "Reinstate" : "Suspend"}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-950">
          ChargeHop Charging Stations ({stations.length})
        </h3>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {stations.map((s) => (
            <div key={s.id} className="rounded border border-cyan-200 bg-white p-3.5">
              <div className="flex items-center justify-between">
                <p className="font-bold text-slate-950">{s.name}</p>
                <span className="font-mono text-[11px] font-bold text-cyan-800">{s.status}</span>
              </div>
              <p className="text-slate-500">{s.address}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
