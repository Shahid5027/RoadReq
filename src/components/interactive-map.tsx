"use client";

import dynamic from "next/dynamic";
import type {
  LeafletMapProps,
  MapIncidentPin,
  MapProviderPin,
  MapStationPin,
} from "@/components/leaflet-map-inner";

const LeafletMapInner = dynamic(() => import("@/components/leaflet-map-inner"), {
  ssr: false,
  loading: () => (
    <div className="flex h-64 w-full items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-xs text-slate-500">
      Loading OpenStreetMap...
    </div>
  ),
});

export type { LeafletMapProps, MapIncidentPin, MapProviderPin, MapStationPin };

export function InteractiveMap(props: LeafletMapProps) {
  return <LeafletMapInner {...props} />;
}
