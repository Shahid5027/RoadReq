"use client";

import React from "react";
import { Check } from "lucide-react";
import { EV_CONNECTOR_LABELS, PROVIDER_TYPE_LABELS, SERVICE_CATALOG } from "@/lib/services";
import { EvConnectorType, ProviderType, ServiceCategoryId } from "@/types/services";

interface ProviderRegFieldsProps {
  businessName: string;
  setBusinessName: (v: string) => void;
  providerTypes: ProviderType[];
  toggleProviderType: (t: ProviderType) => void;
  services: ServiceCategoryId[];
  toggleService: (s: ServiceCategoryId) => void;
  serviceRadiusKm: number;
  setServiceRadiusKm: (v: number) => void;
  maxActiveJobs: number;
  setMaxActiveJobs: (v: number) => void;
  is24x7: boolean;
  setIs24x7: (v: boolean) => void;
  openTime: string;
  setOpenTime: (v: string) => void;
  closeTime: string;
  setCloseTime: (v: string) => void;
  evConnectors: EvConnectorType[];
  toggleConnector: (c: EvConnectorType) => void;
  maxChargingKw: number;
  setMaxChargingKw: (v: number) => void;
  identityNote: string;
  setIdentityNote: (v: string) => void;
}

export function ProviderRegFields(props: ProviderRegFieldsProps) {
  const showEvFields =
    props.providerTypes.includes("mobile_ev_operator") ||
    props.providerTypes.includes("charging_station");

  return (
    <div className="space-y-4 border-t border-slate-200 pt-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Business / Unit Name</label>
          <input
            type="text"
            required
            value={props.businessName}
            onChange={(e) => props.setBusinessName(e.target.value)}
            placeholder="Apex Rescue Unit"
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Service Radius (km)</label>
          <input
            type="number"
            min={1}
            max={100}
            value={props.serviceRadiusKm}
            onChange={(e) => props.setServiceRadiusKm(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Max Concurrent Jobs</label>
          <input
            type="number"
            min={1}
            max={15}
            value={props.maxActiveJobs}
            onChange={(e) => props.setMaxActiveJobs(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">Provider Role Types</label>
        <div className="mt-1.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
          {(Object.keys(PROVIDER_TYPE_LABELS) as ProviderType[]).map((t) => {
            const active = props.providerTypes.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => props.toggleProviderType(t)}
                className={`flex items-center gap-1.5 rounded border px-2 py-1.5 text-left text-[11px] font-medium ${
                  active
                    ? "border-slate-950 bg-slate-950 text-white"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <Check className={`h-3 w-3 ${active ? "opacity-100" : "opacity-0"}`} />
                <span className="truncate">{PROVIDER_TYPE_LABELS[t]}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-slate-700">
          Supported Services ({props.services.length} selected)
        </label>
        <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {SERVICE_CATALOG.map((svc) => {
            const active = props.services.includes(svc.id);
            return (
              <button
                key={svc.id}
                type="button"
                onClick={() => props.toggleService(svc.id)}
                className={`flex items-center justify-between rounded border px-2.5 py-1.5 text-xs ${
                  active
                    ? svc.division === "CHARGEHOP"
                      ? "border-cyan-700 bg-cyan-50 font-semibold text-cyan-900"
                      : "border-amber-600 bg-amber-50 font-semibold text-amber-950"
                    : "border-slate-200 bg-white text-slate-700"
                }`}
              >
                <span>{svc.name}</span>
                <span className="font-mono text-[10px]">{svc.division}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="flex items-center gap-2 text-xs font-semibold text-slate-700">
          <input
            type="checkbox"
            checked={props.is24x7}
            onChange={(e) => props.setIs24x7(e.target.checked)}
          />
          Operate 24/7 Dispatch
        </label>
        {!props.is24x7 && (
          <>
            <input
              type="time"
              value={props.openTime}
              onChange={(e) => props.setOpenTime(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-xs"
            />
            <input
              type="time"
              value={props.closeTime}
              onChange={(e) => props.setCloseTime(e.target.value)}
              className="rounded border border-slate-300 px-2 py-1 text-xs"
            />
          </>
        )}
      </div>

      {showEvFields && (
        <div className="space-y-2 rounded border border-cyan-200 bg-cyan-50/40 p-3">
          <p className="text-xs font-bold text-cyan-900">CHARGEHOP EV Capabilities</p>
          <div className="flex flex-wrap gap-1.5">
            {(["CCS2", "TYPE_2", "CHADEMO", "GBT"] as EvConnectorType[]).map((c) => {
              const active = props.evConnectors.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => props.toggleConnector(c)}
                  className={`rounded border px-2 py-1 text-[11px] font-semibold ${
                    active
                      ? "border-cyan-700 bg-cyan-700 text-white"
                      : "border-slate-300 bg-white text-slate-700"
                  }`}
                >
                  {EV_CONNECTOR_LABELS[c]}
                </button>
              );
            })}
          </div>
          <div className="w-48">
            <label className="block text-[11px] font-semibold text-slate-700">Max Output (kW)</label>
            <input
              type="number"
              min={3}
              max={350}
              value={props.maxChargingKw}
              onChange={(e) => props.setMaxChargingKw(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
            />
          </div>
        </div>
      )}

      <div>
        <label className="block text-xs font-semibold text-slate-700">
          License / Trade ID Reference (for Admin Verification)
        </label>
        <input
          type="text"
          value={props.identityNote}
          onChange={(e) => props.setIdentityNote(e.target.value)}
          placeholder="Commercial Roadside License / GST / EV Operator ID"
          className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
        />
      </div>
    </div>
  );
}
