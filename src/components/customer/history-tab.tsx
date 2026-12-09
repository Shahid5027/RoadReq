"use client";

import React from "react";
import { StatusBadge } from "@/components/status-badge";
import { Incident } from "@/types/incidents";

export function CustomerHistoryTab({
  incidents,
  onSelectIncident,
}: {
  incidents: Incident[];
  onSelectIncident: (id: string) => void;
}) {
  return (
    <div className="space-y-3">
      <h2 className="text-base font-bold text-slate-950">Service History &amp; Payments</h2>
      {incidents.length === 0 ? (
        <div className="rounded border border-slate-200 bg-white p-6 text-xs text-slate-500">
          No past incidents yet.
        </div>
      ) : (
        incidents.map((inc) => (
          <div
            key={inc.id}
            onClick={() => onSelectIncident(inc.id)}
            className={
              "flex cursor-pointer flex-wrap items-center justify-between gap-2 " +
              "rounded border border-slate-200 bg-white p-4 text-xs hover:border-slate-400"
            }
          >
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono font-bold text-slate-500">{inc.referenceCode}</span>
                <StatusBadge status={inc.status} />
              </div>
              <p className="mt-1 font-bold text-slate-950">{inc.title}</p>
              <p className="text-slate-500">
                {inc.dispatches.length} dispatch(es) ·{" "}
                {new Date(inc.createdAt).toLocaleString("en-IN")}
              </p>
            </div>
            <div className="text-right font-mono">
              <p className="font-bold text-slate-950">₹{inc.payment.amountInr}</p>
              <p className="text-[11px] text-slate-500">
                {inc.payment.status} ({inc.payment.method})
              </p>
            </div>
          </div>
        ))
      )}
    </div>
  );
}
