"use client";

import React from "react";
import { StatusBadge } from "@/components/status-badge";
import { getServiceName } from "@/lib/services";
import { Incident, ServiceDispatch } from "@/types/incidents";
import { ProviderProfile } from "@/types/providers";

export function ProviderEarningsTab({
  provider,
  completedJobs,
  totalEarnings,
}: {
  provider: ProviderProfile;
  completedJobs: Array<{ incident: Incident; dispatch: ServiceDispatch }>;
  totalEarnings: number;
}) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded border border-slate-200 bg-white p-3.5 text-xs">
          <p className="text-slate-500">Total Earnings</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-950">₹{totalEarnings}</p>
        </div>
        <div className="rounded border border-slate-200 bg-white p-3.5 text-xs">
          <p className="text-slate-500">Completed Jobs</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-950">
            {provider.completedJobsCount}
          </p>
        </div>
        <div className="rounded border border-slate-200 bg-white p-3.5 text-xs">
          <p className="text-slate-500">Rating</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-950">
            {provider.ratingCount > 0 ? `${provider.ratingAverage} / 5` : "New"}
          </p>
        </div>
        <div className="rounded border border-slate-200 bg-white p-3.5 text-xs">
          <p className="text-slate-500">Coverage Radius</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-950">
            {provider.serviceRadiusKm} km
          </p>
        </div>
      </div>

      {completedJobs.map(({ incident, dispatch }) => (
        <div
          key={dispatch.id}
          className="flex items-center justify-between rounded border border-slate-200 bg-white p-3.5 text-xs"
        >
          <div>
            <span className="font-mono font-bold text-slate-500">{incident.referenceCode}</span>
            <p className="font-bold text-slate-900">{getServiceName(dispatch.serviceId)}</p>
            <p className="text-slate-500">{incident.location.areaName}</p>
          </div>
          <div className="text-right">
            <StatusBadge status={dispatch.status} />
            <p className="mt-1 font-mono font-bold text-slate-950">
              ₹
              {dispatch.quote?.status === "APPROVED"
                ? dispatch.quote.amountInr
                : dispatch.fare.totalInr}
            </p>
          </div>
        </div>
      ))}
    </div>
  );
}
