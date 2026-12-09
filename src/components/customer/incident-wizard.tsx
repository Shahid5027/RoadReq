"use client";

import React, { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { MediaTriageBar } from "@/components/customer/media-triage-bar";
import { ServiceSelectorGrid } from "@/components/customer/service-selector-grid";
import { VehicleSpecsFields } from "@/components/customer/vehicle-specs-fields";
import { LocationPicker, SelectedLocationValue } from "@/components/location-picker";
import { getServiceDefinition } from "@/lib/services";
import { UrgencyLevel } from "@/types/incidents";
import { AIDiagnosis, SavedAddress, UploadedMedia } from "@/types/platform";
import { EvConnectorType, FuelType, ServiceCategoryId, VehicleClass } from "@/types/services";

interface IncidentWizardProps {
  initialService?: ServiceCategoryId;
  defaultLocation: SelectedLocationValue;
  savedAddresses: SavedAddress[];
  onCreated: (incidentId: string) => Promise<void>;
  onCancel: () => void;
}

export function IncidentWizard({
  initialService,
  defaultLocation,
  savedAddresses,
  onCreated,
  onCancel,
}: IncidentWizardProps) {
  const [selectedServices, setSelectedServices] = useState<ServiceCategoryId[]>(
    initialService ? [initialService] : ["breakdown-assistance"]
  );
  const [urgency, setUrgency] = useState<UrgencyLevel>("HIGH");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [vehicleClass, setVehicleClass] = useState<VehicleClass>("CAR");
  const [fuelType, setFuelType] = useState<FuelType>("PETROL");
  const [makeModel, setMakeModel] = useState("");
  const [plateNumber, setPlateNumber] = useState("");
  const [evConnector, setEvConnector] = useState<EvConnectorType>("CCS2");
  const [batteryPercent, setBatteryPercent] = useState(12);
  const [location, setLocation] = useState<SelectedLocationValue>(defaultLocation);
  const [media, setMedia] = useState<UploadedMedia[]>([]);
  const [uploading, setUploading] = useState(false);
  const [diagnosis, setDiagnosis] = useState<AIDiagnosis | null>(null);
  const [triaging, setTriaging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasEvService = selectedServices.some((id) =>
    ["mobile-ev-charging", "ev-low-battery-rescue", "charging-station-session"].includes(id)
  );
  const showEvSpecs = fuelType === "EV" || fuelType === "HYBRID" || hasEvService;
  const estBaseTotal = selectedServices.reduce(
    (sum, id) => sum + getServiceDefinition(id).baseFareInr,
    0
  );

  function toggleService(id: ServiceCategoryId) {
    setSelectedServices((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : prev.length < 4 ? [...prev, id] : prev
    );
  }

  async function handleUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/uploads", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Upload failed");
        return;
      }
      setMedia((prev) => [...prev, data.media as UploadedMedia]);
    } finally {
      setUploading(false);
    }
  }

  async function handleRunTriage() {
    if (description.trim().length < 4) {
      setError("Describe the issue briefly before running AI triage.");
      return;
    }
    setError(null);
    setTriaging(true);
    try {
      const res = await fetch("/api/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ description, selectedServices, media }),
      });
      const data = await res.json();
      if (res.ok && data.diagnosis) setDiagnosis(data.diagnosis);
    } finally {
      setTriaging(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (selectedServices.length === 0) {
      setError("Select at least one ROADRESQ or CHARGEHOP service.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/incidents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim() || "Roadside Assistance Incident",
          description: description.trim(),
          services: selectedServices,
          urgency,
          vehicle: {
            vehicleClass,
            fuelType: hasEvService && fuelType === "PETROL" ? "EV" : fuelType,
            makeModel: makeModel.trim() || "Passenger Vehicle",
            plateNumber: plateNumber.trim() || "UNSPECIFIED",
            evConnector: showEvSpecs ? evConnector : "NONE",
            batteryPercent: showEvSpecs ? batteryPercent : undefined,
          },
          location,
          media,
          diagnosis: diagnosis ?? undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to dispatch incident");
        return;
      }
      await onCreated(data.incident.id);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex items-center justify-between rounded border border-slate-200 bg-white px-4 py-3">
        <div>
          <h2 className="text-base font-bold text-slate-950">Request Roadside / EV Dispatch</h2>
          <p className="text-xs text-slate-500">
            Select up to 4 independent services coordinated under one parent incident.
          </p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="rounded border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
        >
          Cancel
        </button>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          <AlertTriangle className="h-4 w-4 shrink-0" /> {error}
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 lg:items-start">
        <div className="space-y-4 rounded border border-slate-200 bg-white p-4 sm:p-5 lg:col-span-7">
          <ServiceSelectorGrid selectedServices={selectedServices} onToggle={toggleService} />
          <VehicleSpecsFields
            urgency={urgency}
            setUrgency={setUrgency}
            makeModel={makeModel}
            setMakeModel={setMakeModel}
            plateNumber={plateNumber}
            setPlateNumber={setPlateNumber}
            vehicleClass={vehicleClass}
            setVehicleClass={setVehicleClass}
            fuelType={fuelType}
            setFuelType={setFuelType}
            showEvSpecs={showEvSpecs}
            evConnector={evConnector}
            setEvConnector={setEvConnector}
            batteryPercent={batteryPercent}
            setBatteryPercent={setBatteryPercent}
          />
          <div className="space-y-2 border-t border-slate-100 pt-3">
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700">
              Incident Details
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Headline (e.g., Front-left tyre blowout & 4% EV battery)"
              className="min-h-[40px] w-full rounded border border-slate-300 px-3 py-2 text-xs font-medium"
            />
            <textarea
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe symptoms, highway side, hazards, or EV port lock status..."
              className="w-full rounded border border-slate-300 px-3 py-2 text-xs"
            />
            <MediaTriageBar
              media={media}
              uploading={uploading}
              triaging={triaging}
              diagnosis={diagnosis}
              onUpload={handleUpload}
              onRemoveMedia={(id) => setMedia((prev) => prev.filter((x) => x.id !== id))}
              onRunTriage={() => void handleRunTriage()}
            />
          </div>
        </div>

        <div className="space-y-4 rounded border border-slate-200 bg-white p-4 sm:p-5 lg:sticky lg:top-16 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Breakdown Coordinates
            </label>
            <div className="flex flex-wrap gap-1">
              {savedAddresses.map((addr) => (
                <button
                  key={addr.id}
                  type="button"
                  onClick={() =>
                    setLocation({
                      areaName: addr.areaName,
                      address: addr.address,
                      lat: addr.lat,
                      lng: addr.lng,
                      source: addr.source,
                    })
                  }
                  className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-medium"
                >
                  {addr.label}
                </button>
              ))}
            </div>
          </div>

          <LocationPicker value={location} onChange={setLocation} heightClass="h-52" />

          <div className="space-y-1.5 rounded border border-slate-200 bg-slate-50 p-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600">Dispatches Created</span>
              <span className="font-mono font-bold text-slate-950">
                {selectedServices.length} independent unit(s)
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-600">Base Dispatch Total (excl. distance/tax)</span>
              <span className="font-mono font-bold text-slate-950">₹{estBaseTotal}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className={
              "min-h-[48px] w-full rounded bg-amber-600 py-3 text-xs font-bold uppercase " +
              "tracking-wider text-white hover:bg-amber-700 disabled:opacity-50"
            }
          >
            {submitting
              ? "Matching Providers..."
              : `Dispatch ${selectedServices.length} Service Unit(s)`}
          </button>
        </div>
      </div>
    </form>
  );
}
