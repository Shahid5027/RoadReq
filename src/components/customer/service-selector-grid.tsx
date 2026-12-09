"use client";

import React from "react";
import { Check } from "lucide-react";
import { ServiceIcon } from "@/components/service-icon";
import { SERVICE_CATALOG } from "@/lib/services";
import { ServiceCategoryId } from "@/types/services";

export function ServiceSelectorGrid({
  selectedServices,
  onToggle,
}: {
  selectedServices: ServiceCategoryId[];
  onToggle: (id: ServiceCategoryId) => void;
}) {
  return (
    <div>
      <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
        1. Select Services ({selectedServices.length}/4)
      </label>
      <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
        {SERVICE_CATALOG.map((svc) => {
          const active = selectedServices.includes(svc.id);
          const isCh = svc.division === "CHARGEHOP";
          const activeCls = isCh
            ? "border-cyan-700 bg-cyan-50"
            : "border-amber-600 bg-amber-50";
          const badgeCls = isCh
            ? "bg-cyan-100 text-cyan-800"
            : "bg-amber-100 text-amber-800";
          return (
            <button
              key={svc.id}
              type="button"
              onClick={() => onToggle(svc.id)}
              className={`flex items-start justify-between rounded-md border p-2.5 text-left ${
                active ? activeCls : "border-slate-200 bg-white hover:border-slate-400"
              }`}
            >
              <div className="flex items-start gap-2.5">
                <div className={`mt-0.5 rounded p-1 ${badgeCls}`}>
                  <ServiceIcon serviceId={svc.id} className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-950">{svc.name}</p>
                  <p className="text-[11px] text-slate-600">{svc.shortDesc}</p>
                </div>
              </div>
              <span className="ml-2 flex items-center gap-1 font-mono text-[10px] font-bold">
                {active && <Check className="h-3.5 w-3.5 text-emerald-700" />}
                {svc.division}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
