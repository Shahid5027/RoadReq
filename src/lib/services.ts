import {
  EvConnectorType,
  ProviderType,
  ServiceCategoryId,
  ServiceDefinition,
} from "@/types/services";

export const PROVIDER_TYPE_LABELS: Record<ProviderType, string> = {
  mechanic: "Roadside Mechanic",
  towing_operator: "Towing Operator",
  tyre_technician: "Tyre Technician",
  battery_provider: "Battery Specialist",
  fuel_delivery: "Fuel Delivery Unit",
  mobile_ev_operator: "Mobile EV Charging Unit",
  charging_station: "EV Charging Station",
};

export const EV_CONNECTOR_LABELS: Record<EvConnectorType, string> = {
  CCS2: "CCS2 DC Fast",
  TYPE_2: "Type 2 AC",
  CHADEMO: "CHAdeMO",
  GBT: "GB/T",
  NONE: "Not Applicable",
};

export const SERVICE_CATALOG: ServiceDefinition[] = [
  {
    id: "breakdown-assistance",
    division: "ROADRESQ",
    name: "Breakdown Assistance",
    shortDesc: "On-spot diagnostics and emergency roadside stabilization",
    iconName: "ShieldAlert",
    compatibleProviderTypes: ["mechanic", "towing_operator"],
    baseFareInr: 499,
    typicalPriceRange: "₹499–₹1,400",
    typicalEtaMinutes: 18,
    typicalDuration: "30–55 mins",
    requiresEvSpecs: false,
  },
  {
    id: "mechanical-repair",
    division: "ROADRESQ",
    name: "Mechanical Repair",
    shortDesc: "Belt, starter motor, alternator, cooling & brake repairs",
    iconName: "Wrench",
    compatibleProviderTypes: ["mechanic"],
    baseFareInr: 599,
    typicalPriceRange: "₹599–₹2,400",
    typicalDuration: "45–90 mins",
    typicalEtaMinutes: 22,
    requiresEvSpecs: false,
  },
  {
    id: "emergency-towing",
    division: "ROADRESQ",
    name: "Emergency Towing",
    shortDesc: "Flatbed & wheel-lift vehicle transport to service center",
    iconName: "Truck",
    compatibleProviderTypes: ["towing_operator"],
    baseFareInr: 1200,
    typicalPriceRange: "₹1,200–₹4,200",
    typicalEtaMinutes: 25,
    typicalDuration: "40–90 mins",
    requiresEvSpecs: false,
  },
  {
    id: "flat-tyre",
    division: "ROADRESQ",
    name: "Flat Tyre Assistance",
    shortDesc: "Tubeless puncture repair, spare wheel swap & valve fix",
    iconName: "Disc",
    compatibleProviderTypes: ["tyre_technician", "mechanic"],
    baseFareInr: 399,
    typicalPriceRange: "₹399–₹1,100",
    typicalEtaMinutes: 15,
    typicalDuration: "20–40 mins",
    requiresEvSpecs: false,
  },
  {
    id: "battery-jumpstart",
    division: "ROADRESQ",
    name: "Battery Jump-Start",
    shortDesc: "12V auxiliary battery boost, terminal cleaning & test",
    iconName: "BatteryCharging",
    compatibleProviderTypes: ["battery_provider", "mechanic"],
    baseFareInr: 449,
    typicalPriceRange: "₹449–₹950",
    typicalEtaMinutes: 16,
    typicalDuration: "20–35 mins",
    requiresEvSpecs: false,
  },
  {
    id: "fuel-delivery",
    division: "ROADRESQ",
    name: "Fuel Delivery",
    shortDesc: "Sealed emergency petrol or diesel delivery & priming",
    iconName: "Fuel",
    compatibleProviderTypes: ["fuel_delivery"],
    baseFareInr: 349,
    typicalPriceRange: "₹349 + Fuel",
    typicalEtaMinutes: 18,
    typicalDuration: "15–30 mins",
    requiresEvSpecs: false,
  },
  {
    id: "vehicle-recovery",
    division: "ROADRESQ",
    name: "Vehicle Recovery",
    shortDesc: "Winch extraction from ditches, mud, or tight ramps",
    iconName: "Anchor",
    compatibleProviderTypes: ["towing_operator"],
    baseFareInr: 1600,
    typicalPriceRange: "₹1,600–₹5,500",
    typicalEtaMinutes: 28,
    typicalDuration: "45–120 mins",
    requiresEvSpecs: false,
  },
  {
    id: "mobile-ev-charging",
    division: "CHARGEHOP",
    name: "Mobile EV Charging",
    shortDesc: "High-output DC/AC mobile battery van dispatched to you",
    iconName: "Zap",
    compatibleProviderTypes: ["mobile_ev_operator"],
    baseFareInr: 799,
    typicalPriceRange: "₹799–₹2,200",
    typicalEtaMinutes: 20,
    typicalDuration: "25–45 mins",
    requiresEvSpecs: true,
  },
  {
    id: "ev-low-battery-rescue",
    division: "CHARGEHOP",
    name: "Emergency Low-Battery Rescue",
    shortDesc: "Priority zero-SoC boost + recovery to nearest fast charger",
    iconName: "PlugZap",
    compatibleProviderTypes: ["mobile_ev_operator", "towing_operator"],
    baseFareInr: 899,
    typicalPriceRange: "₹899–₹2,800",
    typicalEtaMinutes: 18,
    typicalDuration: "30–60 mins",
    requiresEvSpecs: true,
  },
  {
    id: "charging-station-session",
    division: "CHARGEHOP",
    name: "Charging Station Assist",
    shortDesc: "Reserve compatible ChargeHop station bay & connector",
    iconName: "MapPin",
    compatibleProviderTypes: ["charging_station"],
    baseFareInr: 199,
    typicalPriceRange: "₹18–₹26 / kWh",
    typicalEtaMinutes: 10,
    typicalDuration: "20–50 mins",
    requiresEvSpecs: true,
  },
];

export const SERVICE_MAP: Record<ServiceCategoryId, ServiceDefinition> =
  Object.fromEntries(SERVICE_CATALOG.map((s) => [s.id, s])) as Record<
    ServiceCategoryId,
    ServiceDefinition
  >;

export function getServiceDefinition(id: ServiceCategoryId): ServiceDefinition {
  return SERVICE_MAP[id];
}

export function getServiceName(id: ServiceCategoryId): string {
  return SERVICE_MAP[id]?.name ?? id;
}

export function getServicesByDivision(division: "ROADRESQ" | "CHARGEHOP") {
  return SERVICE_CATALOG.filter((s) => s.division === division);
}
