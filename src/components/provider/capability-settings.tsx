"use client";

import React, { useState } from "react";
import { LocationPicker, SelectedLocationValue } from "@/components/location-picker";
import { EV_CONNECTOR_LABELS, SERVICE_CATALOG } from "@/lib/services";
import { ChargingStation, ProviderProfile } from "@/types/providers";
import { EvConnectorType, ServiceCategoryId } from "@/types/services";

export function CapabilitySettings({
  provider,
  stations,
  onSaved,
}: {
  provider: ProviderProfile;
  stations: ChargingStation[];
  onSaved: () => Promise<void>;
}) {
  const [services, setServices] = useState<ServiceCategoryId[]>(provider.services);
  const [radiusKm, setRadiusKm] = useState(provider.serviceRadiusKm);
  const [maxJobs, setMaxJobs] = useState(provider.maxActiveJobs);
  const [is24x7, setIs24x7] = useState(provider.operatingHours.is24x7);
  const [openTime, setOpenTime] = useState(provider.operatingHours.openTime);
  const [closeTime, setCloseTime] = useState(provider.operatingHours.closeTime);
  const [evConnectors, setEvConnectors] = useState<EvConnectorType[]>(
    provider.capabilities.evConnectors
  );
  const [location, setLocation] = useState<SelectedLocationValue>({
    areaName: provider.location.areaName,
    address: provider.location.address,
    lat: provider.location.lat,
    lng: provider.location.lng,
    source: "MAP_PIN",
  });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  function toggleSvc(id: ServiceCategoryId) {
    setServices((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((s) => s !== id) : prev) : [...prev, id]
    );
  }

  function toggleConn(c: EvConnectorType) {
    setEvConnectors((prev) =>
      prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch(`/api/providers/${provider.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          services,
          serviceRadiusKm: Number(radiusKm),
          maxActiveJobs: Number(maxJobs),
          operatingHours: {
            ...provider.operatingHours,
            is24x7,
            openTime,
            closeTime,
          },
          capabilities: { evConnectors },
          location: {
            areaName: location.areaName,
            address: location.address,
            lat: location.lat,
            lng: location.lng,
          },
        }),
      });
      if (res.ok) setMsg("Capabilities & dispatch coverage saved.");
      await onSaved();
    } finally {
      setBusy(false);
    }
  }

  async function updateStationPorts(station: ChargingStation, connectorIdx: number, delta: number) {
    const nextConnectors = station.connectors.map((c, idx) =>
      idx === connectorIdx
        ? {
            ...c,
            availablePorts: Math.max(0, Math.min(c.totalPorts, c.availablePorts + delta)),
          }
        : c
    );
    await fetch(`/api/stations/${station.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ connectors: nextConnectors }),
    });
    await onSaved();
  }

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleSave}
        className="space-y-4 rounded-md border border-slate-200 bg-white p-5 text-xs"
      >
        <div className="flex items-center justify-between border-b border-slate-100 pb-2">
          <h3 className="text-sm font-bold text-slate-950">
            Service Coverage &amp; Capabilities
          </h3>
          {msg && <span className="font-semibold text-emerald-700">{msg}</span>}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="block font-semibold text-slate-700">Coverage Radius (km)</label>
            <input
              type="number"
              min={1}
              max={100}
              value={radiusKm}
              onChange={(e) => setRadiusKm(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="block font-semibold text-slate-700">Max Concurrent Jobs</label>
            <input
              type="number"
              min={1}
              max={15}
              value={maxJobs}
              onChange={(e) => setMaxJobs(Number(e.target.value))}
              className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
          </div>
          <div className="flex items-end gap-2">
            <label className="flex items-center gap-2 font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={is24x7}
                onChange={(e) => setIs24x7(e.target.checked)}
              />
              24/7 Active
            </label>
            {!is24x7 && (
              <div className="flex gap-1">
                <input
                  type="time"
                  value={openTime}
                  onChange={(e) => setOpenTime(e.target.value)}
                  className="rounded border border-slate-300 px-1.5 py-1"
                />
                <input
                  type="time"
                  value={closeTime}
                  onChange={(e) => setCloseTime(e.target.value)}
                  className="rounded border border-slate-300 px-1.5 py-1"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-slate-700">Active Services</label>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {SERVICE_CATALOG.map((svc) => {
              const active = services.includes(svc.id);
              return (
                <button
                  key={svc.id}
                  type="button"
                  onClick={() => toggleSvc(svc.id)}
                  className={`rounded border px-2 py-1.5 text-left font-medium ${
                    active
                      ? "border-slate-950 bg-slate-950 text-white"
                      : "border-slate-200 bg-white text-slate-700"
                  }`}
                >
                  {svc.name}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-slate-700">EV Connectors</label>
          <div className="flex flex-wrap gap-1.5">
            {(["CCS2", "TYPE_2", "CHADEMO", "GBT"] as EvConnectorType[]).map((c) => {
              const active = evConnectors.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleConn(c)}
                  className={`rounded border px-2.5 py-1 font-semibold ${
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
        </div>

        <div>
          <label className="mb-1.5 block font-semibold text-slate-700">Dispatch Base Coordinates</label>
          <LocationPicker value={location} onChange={setLocation} heightClass="h-44" />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="rounded-md bg-slate-950 px-4 py-2 font-bold text-white hover:bg-slate-800"
        >
          {busy ? "Saving..." : "Save Coverage & Capabilities"}
        </button>
      </form>

      {stations.length > 0 && (
        <div className="space-y-3 rounded-md border border-cyan-200 bg-white p-5 text-xs">
          <h3 className="text-sm font-bold text-cyan-900">ChargeHop Station Port Availability</h3>
          {stations.map((stn) => (
            <div key={stn.id} className="space-y-2 rounded border border-slate-200 p-3">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-950">{stn.name}</span>
                <span className="font-mono text-[11px] text-cyan-800">{stn.status}</span>
              </div>
              {stn.connectors.map((c, idx) => (
                <div key={`${c.type}-${idx}`} className="flex items-center justify-between">
                  <span>
                    {EV_CONNECTOR_LABELS[c.type]} ({c.powerKw}kW):{" "}
                    <strong className="font-mono">
                      {c.availablePorts}/{c.totalPorts} free
                    </strong>
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => void updateStationPorts(stn, idx, -1)}
                      className="rounded border border-slate-300 px-2 py-0.5 font-mono"
                    >
                      -1
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateStationPorts(stn, idx, 1)}
                      className="rounded border border-slate-300 px-2 py-0.5 font-mono"
                    >
                      +1
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
