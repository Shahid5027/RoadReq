"use client";

import React, { useCallback, useEffect, useState } from "react";
import { MapPin, Navigation, RefreshCw, Zap } from "lucide-react";
import { InteractiveMap } from "@/components/interactive-map";
import { EV_CONNECTOR_LABELS } from "@/lib/services";
import { ChargingStation } from "@/types/providers";

interface StationWithDistance extends ChargingStation {
  isOpenNow?: boolean;
  totalAvailablePorts?: number;
  distanceKm?: number;
}

export function StationDiscovery({
  userLat,
  userLng,
  onRequestMobileCharge,
}: {
  userLat: number;
  userLng: number;
  onRequestMobileCharge: () => void;
}) {
  const [stations, setStations] = useState<StationWithDistance[]>([]);
  const [connector, setConnector] = useState("ALL");
  const [onlyAvailable, setOnlyAvailable] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadStations = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(userLat),
        lng: String(userLng),
        connector,
        available: String(onlyAvailable),
      });
      const res = await fetch(`/api/stations?${qs.toString()}`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        setStations(data.stations ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [userLat, userLng, connector, onlyAvailable]);

  useEffect(() => {
    void loadStations();
  }, [loadStations]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-slate-200 bg-white p-4">
        <div>
          <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-700">
            CHARGEHOP NETWORK
          </p>
          <h2 className="text-base font-bold text-slate-950">
            EV Charging Stations &amp; Live Port Telemetry
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={connector}
            onChange={(e) => setConnector(e.target.value)}
            className="min-h-[38px] rounded border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
          >
            <option value="ALL">All Connectors</option>
            <option value="CCS2">CCS2 DC Fast</option>
            <option value="TYPE_2">Type 2 AC</option>
            <option value="CHADEMO">CHAdeMO</option>
            <option value="GBT">GB/T</option>
          </select>
          <label className="flex min-h-[38px] items-center gap-1.5 rounded border border-slate-200 px-2.5 font-medium text-slate-700">
            <input
              type="checkbox"
              checked={onlyAvailable}
              onChange={(e) => setOnlyAvailable(e.target.checked)}
            />
            Available
          </label>
          <button
            type="button"
            onClick={() => void loadStations()}
            className="inline-flex min-h-[38px] items-center gap-1 rounded border border-slate-300 px-3 font-semibold"
          >
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="lg:sticky lg:top-16 lg:col-span-6">
          <InteractiveMap
            centerLat={userLat}
            centerLng={userLng}
            primaryLabel="Your Location"
            stations={stations.map((s) => ({
              id: s.id,
              name: s.name,
              availablePorts: s.totalAvailablePorts ?? 0,
              status: s.status,
              lat: s.lat,
              lng: s.lng,
            }))}
            heightClass="h-64 lg:h-[420px]"
          />
        </div>

        <div className="space-y-3 lg:col-span-6">
          {loading ? (
            <div className="rounded border border-slate-200 bg-white p-6 text-center text-xs text-slate-500">
              Loading ChargeHop stations...
            </div>
          ) : stations.length === 0 ? (
            <div className="space-y-3 rounded border border-slate-200 bg-white p-6 text-center text-xs text-slate-600">
              <p>No ChargeHop stations match your filters nearby.</p>
              <button
                type="button"
                onClick={onRequestMobileCharge}
                className="inline-flex min-h-[42px] items-center gap-1.5 rounded bg-cyan-700 px-4 py-2 font-semibold text-white"
              >
                <Zap className="h-3.5 w-3.5" /> Dispatch Mobile EV Van Instead
              </button>
            </div>
          ) : (
            stations.map((stn) => (
              <div
                key={stn.id}
                className="space-y-3 rounded border border-slate-200 bg-white p-4 text-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-950">{stn.name}</h3>
                    <p className="text-slate-500">{stn.address}</p>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      stn.status === "AVAILABLE"
                        ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                        : "border-slate-300 bg-slate-100 text-slate-600"
                    }`}
                  >
                    {stn.status}
                  </span>
                </div>

                <div className="space-y-1.5">
                  {stn.connectors.map((c, idx) => {
                    const pct = Math.round((c.availablePorts / Math.max(1, c.totalPorts)) * 100);
                    return (
                      <div key={`${c.type}-${idx}`} className="rounded border border-slate-100 bg-slate-50 p-2">
                        <div className="flex items-center justify-between font-mono text-[11px]">
                          <span className="font-bold text-cyan-900">
                            {EV_CONNECTOR_LABELS[c.type]} · {c.powerKw}kW
                          </span>
                          <span className="text-slate-700">
                            {c.availablePorts}/{c.totalPorts} free · ₹{c.pricePerKwhInr}/kWh
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-200">
                          <div className="h-full bg-cyan-600" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                    <MapPin className="h-3.5 w-3.5 text-cyan-700" />
                    {stn.distanceKm ?? "-"} km away
                  </span>
                  <a
                    href={`https://www.openstreetmap.org/directions?to=${stn.lat},${stn.lng}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-cyan-700 hover:underline"
                  >
                    <Navigation className="h-3.5 w-3.5" /> Navigate
                  </a>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
