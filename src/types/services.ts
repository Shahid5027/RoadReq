export type DivisionId = "ROADRESQ" | "CHARGEHOP";

export type RoadresqServiceId =
  | "breakdown-assistance"
  | "mechanical-repair"
  | "emergency-towing"
  | "flat-tyre"
  | "battery-jumpstart"
  | "fuel-delivery"
  | "vehicle-recovery";

export type ChargehopServiceId =
  | "mobile-ev-charging"
  | "ev-low-battery-rescue"
  | "charging-station-session";

export type ServiceCategoryId = RoadresqServiceId | ChargehopServiceId;

export type ProviderType =
  | "mechanic"
  | "towing_operator"
  | "tyre_technician"
  | "battery_provider"
  | "fuel_delivery"
  | "mobile_ev_operator"
  | "charging_station";

export type EvConnectorType = "CCS2" | "TYPE_2" | "CHADEMO" | "GBT" | "NONE";

export type FuelType = "PETROL" | "DIESEL" | "EV" | "HYBRID" | "CNG";

export type VehicleClass = "TWO_WHEELER" | "CAR" | "SUV" | "LIGHT_COMMERCIAL";

export interface ServiceDefinition {
  id: ServiceCategoryId;
  division: DivisionId;
  name: string;
  shortDesc: string;
  iconName: string;
  compatibleProviderTypes: ProviderType[];
  baseFareInr: number;
  typicalPriceRange: string;
  typicalEtaMinutes: number;
  typicalDuration: string;
  requiresEvSpecs: boolean;
}
