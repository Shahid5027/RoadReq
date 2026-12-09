import React from "react";
import {
  Anchor,
  BatteryCharging,
  Disc,
  Fuel,
  MapPin,
  PlugZap,
  ShieldAlert,
  Truck,
  Wrench,
  Zap,
} from "lucide-react";
import { ServiceCategoryId } from "@/types/services";

const ICON_MAP: Record<
  ServiceCategoryId,
  React.ComponentType<{ className?: string }>
> = {
  "breakdown-assistance": ShieldAlert,
  "mechanical-repair": Wrench,
  "emergency-towing": Truck,
  "flat-tyre": Disc,
  "battery-jumpstart": BatteryCharging,
  "fuel-delivery": Fuel,
  "vehicle-recovery": Anchor,
  "mobile-ev-charging": Zap,
  "ev-low-battery-rescue": PlugZap,
  "charging-station-session": MapPin,
};

export function ServiceIcon({
  serviceId,
  className = "h-5 w-5",
}: {
  serviceId: ServiceCategoryId;
  className?: string;
}) {
  const Icon = ICON_MAP[serviceId] ?? Wrench;
  return <Icon className={className} />;
}
