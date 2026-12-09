"use client";

import React from "react";
import { AlertTriangle, Check, CircleDot } from "lucide-react";
import { IncidentEvent, IncidentLifecycleStatus } from "@/types/incidents";

const PRIMARY_STAGES: Array<{ key: IncidentLifecycleStatus; label: string }> = [
  { key: "CREATED", label: "Created" },
  { key: "MATCHING", label: "Matching Providers" },
  { key: "OFFERED", label: "Priority Offer" },
  { key: "ACCEPTED", label: "Assigned" },
  { key: "PROVIDER_EN_ROUTE", label: "En Route" },
  { key: "ARRIVED", label: "Arrived" },
  { key: "IN_PROGRESS", label: "In Progress" },
  { key: "COMPLETED", label: "Completed" },
];

export function IncidentTimeline({
  status,
  events,
  title = "Lifecycle & Audit Trail",
}: {
  status: IncidentLifecycleStatus;
  events: IncidentEvent[];
  title?: string;
}) {
  const stageIdx = PRIMARY_STAGES.findIndex((s) => s.key === status);
  const isException = [
    "CUSTOMER_CANCELLED",
    "PROVIDER_CANCELLED",
    "NO_PROVIDER_AVAILABLE",
    "FAILED",
  ].includes(status);

  return (
    <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700">
          {title}
        </h4>
        <span className="font-mono text-[11px] text-slate-500">
          {isException
            ? status.replaceAll("_", " ")
            : `Step ${Math.max(1, stageIdx + 1)}/${PRIMARY_STAGES.length}`}
        </span>
      </div>

      {isException && (
        <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-800">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          <span>Current status: {status.replaceAll("_", " ")}</span>
        </div>
      )}

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {PRIMARY_STAGES.map((stage, idx) => {
          const done = !isException && stageIdx > idx;
          const current = !isException && stageIdx === idx;
          return (
            <div
              key={stage.key}
              className={`flex items-center gap-1.5 rounded border px-2 py-1 text-[11px] ${
                done
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : current
                    ? "border-amber-300 bg-amber-50 font-semibold text-amber-900"
                    : "border-slate-200 bg-slate-50 text-slate-400"
              }`}
            >
              {done ? (
                <Check className="h-3 w-3 shrink-0" />
              ) : (
                <CircleDot className="h-3 w-3 shrink-0" />
              )}
              <span className="truncate">{stage.label}</span>
            </div>
          );
        })}
      </div>

      <div className="max-h-40 space-y-1.5 overflow-y-auto border-t border-slate-100 pt-2.5">
        {events
          .slice()
          .reverse()
          .map((evt) => (
            <div
              key={evt.id}
              className="flex items-start justify-between gap-2 text-[11px]"
            >
              <span className="text-slate-700">
                <span className="font-semibold text-slate-900">{evt.actorName}:</span>{" "}
                {evt.message}
              </span>
              <span className="shrink-0 font-mono text-[10px] text-slate-400">
                {new Date(evt.createdAt).toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                  hour12: false,
                })}
              </span>
            </div>
          ))}
      </div>
    </div>
  );
}
