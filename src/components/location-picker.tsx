"use client";

import React, { useState } from "react";
import { Crosshair, Loader2, MapPin, Search } from "lucide-react";
import { InteractiveMap } from "@/components/interactive-map";

export interface SelectedLocationValue {
  areaName: string;
  address: string;
  lat: number;
  lng: number;
  source: "GPS" | "MAP_PIN" | "MANUAL";
}

interface LocationPickerProps {
  value: SelectedLocationValue;
  onChange: (next: SelectedLocationValue) => void;
  heightClass?: string;
}

interface GeocodeSuggestion {
  displayName: string;
  areaName: string;
  lat: number;
  lng: number;
}

export function LocationPicker({
  value,
  onChange,
  heightClass = "h-56",
}: LocationPickerProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [suggestions, setSuggestions] = useState<GeocodeSuggestion[]>([]);
  const [gpsBusy, setGpsBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  async function handleSearchAddress(e: React.FormEvent) {
    e.preventDefault();
    if (searchQuery.trim().length < 2) return;
    setSearching(true);
    setStatusNote(null);
    try {
      const res = await fetch(
        `/api/geocode?q=${encodeURIComponent(searchQuery.trim())}`
      );
      const data = await res.json();
      setSuggestions(data.results ?? []);
      if ((data.results ?? []).length === 0) {
        setStatusNote(
          data.unavailable
            ? "Geocoding unavailable. Drag the map pin or enter address manually."
            : "No matches found. Try a broader locality or drag the pin."
        );
      }
    } catch {
      setStatusNote("Address search unreachable. Drag map pin or enter manually.");
    } finally {
      setSearching(false);
    }
  }

  function handleSelectSuggestion(s: GeocodeSuggestion) {
    setSuggestions([]);
    setStatusNote(`Pinned: ${s.areaName}`);
    onChange({
      areaName: s.areaName,
      address: s.displayName,
      lat: s.lat,
      lng: s.lng,
      source: "MAP_PIN",
    });
  }

  function handleDetectGps() {
    if (!navigator.geolocation) {
      setStatusNote("Browser geolocation is not supported on this device.");
      return;
    }
    setGpsBusy(true);
    setStatusNote("Acquiring GPS coordinates...");
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        let areaName = value.areaName || "Current Location";
        let address = `${lat}, ${lng}`;
        try {
          const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
          if (res.ok) {
            const rev = await res.json();
            if (rev.areaName) areaName = rev.areaName;
            if (rev.displayName) address = rev.displayName;
          }
        } catch {
          // Keep raw coordinates
        }
        onChange({ areaName, address, lat, lng, source: "GPS" });
        setStatusNote("GPS fix acquired.");
        setGpsBusy(false);
      },
      () => {
        setGpsBusy(false);
        setStatusNote("Location permission denied. Search or drag the map pin.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  async function handlePinMove(lat: number, lng: number) {
    onChange({ ...value, lat, lng, source: "MAP_PIN" });
    try {
      const res = await fetch(`/api/geocode?lat=${lat}&lng=${lng}`);
      if (res.ok) {
        const rev = await res.json();
        onChange({
          areaName: rev.areaName || value.areaName,
          address: rev.displayName || value.address,
          lat,
          lng,
          source: "MAP_PIN",
        });
      }
    } catch {
      // Keep coordinates
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSearchAddress(e);
              }
            }}
            placeholder="Search street, highway, or landmark..."
            className={
              "w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 " +
              "text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            }
          />
        </div>
        <button
          type="button"
          onClick={(e) => void handleSearchAddress(e)}
          disabled={searching}
          className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          {searching ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Find"}
        </button>
        <button
          type="button"
          onClick={handleDetectGps}
          disabled={gpsBusy}
          className={
            "inline-flex items-center gap-1.5 rounded-md bg-slate-950 px-3 py-1.5 " +
            "text-xs font-semibold text-white hover:bg-slate-800"
          }
        >
          {gpsBusy ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Crosshair className="h-3.5 w-3.5 text-cyan-400" />
          )}
          Use GPS
        </button>
      </div>

      {suggestions.length > 0 && (
        <div className="divide-y divide-slate-100 rounded-md border border-slate-200 bg-white">
          {suggestions.map((s, idx) => (
            <button
              key={`${s.lat}-${idx}`}
              type="button"
              onClick={() => handleSelectSuggestion(s)}
              className="flex w-full items-start gap-2 px-3 py-2 text-left text-xs hover:bg-slate-50"
            >
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
              <span className="text-slate-700">{s.displayName}</span>
            </button>
          ))}
        </div>
      )}

      {statusNote && (
        <p className="text-[11px] font-medium text-slate-600">{statusNote}</p>
      )}

      <InteractiveMap
        centerLat={value.lat}
        centerLng={value.lng}
        primaryLabel="Incident Pin"
        interactivePin
        onPinMove={(lat, lng) => void handlePinMove(lat, lng)}
        heightClass={heightClass}
      />

      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={value.areaName}
          onChange={(e) =>
            onChange({ ...value, areaName: e.target.value, source: "MANUAL" })
          }
          placeholder="Locality / Highway Zone"
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
        />
        <input
          type="text"
          value={value.address}
          onChange={(e) =>
            onChange({ ...value, address: e.target.value, source: "MANUAL" })
          }
          placeholder="Full street address or milestone"
          className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs focus:border-slate-900 focus:outline-none"
        />
      </div>
    </div>
  );
}
