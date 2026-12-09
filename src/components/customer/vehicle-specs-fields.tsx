"use client";

import React from "react";
import { EV_CONNECTOR_LABELS } from "@/lib/services";
import { UrgencyLevel } from "@/types/incidents";
import { EvConnectorType, FuelType, VehicleClass } from "@/types/services";

interface VehicleSpecsFieldsProps {
  urgency: UrgencyLevel;
  setUrgency: (v: UrgencyLevel) => void;
  makeModel: string;
  setMakeModel: (v: string) => void;
  plateNumber: string;
  setPlateNumber: (v: string) => void;
  vehicleClass: VehicleClass;
  setVehicleClass: (v: VehicleClass) => void;
  fuelType: FuelType;
  setFuelType: (v: FuelType) => void;
  showEvSpecs: boolean;
  evConnector: EvConnectorType;
  setEvConnector: (v: EvConnectorType) => void;
  batteryPercent: number;
  setBatteryPercent: (v: number) => void;
}

export function VehicleSpecsFields(props: VehicleSpecsFieldsProps) {
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Urgency</label>
          <select
            value={props.urgency}
            onChange={(e) => props.setUrgency(e.target.value as UrgencyLevel)}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-semibold"
          >
            <option value="STANDARD">Standard</option>
            <option value="HIGH">High (Roadside Stranded)</option>
            <option value="CRITICAL">Critical (Highway / Safety Risk)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">
            Vehicle Make &amp; Model
          </label>
          <input
            type="text"
            required
            value={props.makeModel}
            onChange={(e) => props.setMakeModel(e.target.value)}
            placeholder="Tata Nexon EV / Hyundai Creta"
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Plate Number</label>
          <input
            type="text"
            required
            value={props.plateNumber}
            onChange={(e) => props.setPlateNumber(e.target.value)}
            placeholder="KA-01-MJ-4820"
            className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-2 text-xs uppercase"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700">Class</label>
          <select
            value={props.vehicleClass}
            onChange={(e) => props.setVehicleClass(e.target.value as VehicleClass)}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="CAR">Sedan / Hatch</option>
            <option value="SUV">SUV / Crossover</option>
            <option value="TWO_WHEELER">Two-Wheeler</option>
            <option value="LIGHT_COMMERCIAL">Light Commercial</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700">Powertrain</label>
          <select
            value={props.fuelType}
            onChange={(e) => props.setFuelType(e.target.value as FuelType)}
            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs"
          >
            <option value="PETROL">Petrol</option>
            <option value="DIESEL">Diesel</option>
            <option value="EV">Electric (EV)</option>
            <option value="HYBRID">Hybrid</option>
            <option value="CNG">CNG</option>
          </select>
        </div>
        {props.showEvSpecs && (
          <>
            <div>
              <label className="block text-xs font-semibold text-cyan-800">EV Connector</label>
              <select
                value={props.evConnector}
                onChange={(e) => props.setEvConnector(e.target.value as EvConnectorType)}
                className="mt-1 w-full rounded-md border border-cyan-300 bg-cyan-50 px-2 py-1.5 text-xs"
              >
                {(["CCS2", "TYPE_2", "CHADEMO", "GBT"] as EvConnectorType[]).map((c) => (
                  <option key={c} value={c}>
                    {EV_CONNECTOR_LABELS[c]}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-cyan-800">Battery %</label>
              <input
                type="number"
                min={0}
                max={100}
                value={props.batteryPercent}
                onChange={(e) => props.setBatteryPercent(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-cyan-300 bg-cyan-50 px-2 py-1.5 text-xs"
              />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
