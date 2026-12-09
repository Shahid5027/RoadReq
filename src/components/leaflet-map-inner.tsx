"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { calculateDistanceKm } from "@/lib/geo";

export interface MapProviderPin {
  id: string;
  label: string;
  sublabel?: string;
  lat: number;
  lng: number;
  isOnline?: boolean;
  isAssigned?: boolean;
}

export interface MapStationPin {
  id: string;
  name: string;
  availablePorts: number;
  status: string;
  lat: number;
  lng: number;
}

export interface MapIncidentPin {
  id: string;
  referenceCode: string;
  urgency: string;
  lat: number;
  lng: number;
}

export interface LeafletMapProps {
  centerLat: number;
  centerLng: number;
  primaryLabel?: string;
  providers?: MapProviderPin[];
  stations?: MapStationPin[];
  incidents?: MapIncidentPin[];
  interactivePin?: boolean;
  onPinMove?: (lat: number, lng: number) => void;
  heightClass?: string;
}

function createPinIcon(color: string, label: string) {
  const safe = label.replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return L.divIcon({
    className: "rr-leaflet-pin",
    html:
      `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);">` +
      `<div style="background:${color};color:#fff;font-size:10px;font-weight:700;padding:2px 6px;` +
      `border-radius:4px;white-space:nowrap;border:1.5px solid #fff;box-shadow:0 1px 4px rgba(0,0,0,0.3);">${safe}</div>` +
      `<div style="width:9px;height:9px;border-radius:9999px;background:${color};border:2px solid #fff;margin-top:2px;"></div>` +
      `</div>`,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

export default function LeafletMapInner({
  centerLat,
  centerLng,
  primaryLabel = "Incident Location",
  providers = [],
  stations = [],
  incidents = [],
  interactivePin = false,
  onPinMove,
  heightClass = "h-72",
}: LeafletMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const onPinMoveRef = useRef(onPinMove);

  useEffect(() => {
    onPinMoveRef.current = onPinMove;
  }, [onPinMove]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    const map = L.map(containerRef.current, {
      center: [centerLat, centerLng],
      zoom: 13,
      zoomControl: true,
    });
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19,
    }).addTo(map);
    layerGroupRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const primaryMarker = L.marker([centerLat, centerLng], {
      draggable: interactivePin,
      icon: createPinIcon("#0F172A", primaryLabel),
    }).addTo(group);

    if (interactivePin) {
      primaryMarker.on("dragend", () => {
        const pos = primaryMarker.getLatLng();
        onPinMoveRef.current?.(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
      });
      map.off("click");
      map.on("click", (e: L.LeafletMouseEvent) => {
        onPinMoveRef.current?.(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
      });
    }

    for (const p of providers) {
      const dist = calculateDistanceKm(centerLat, centerLng, p.lat, p.lng);
      const color = p.isAssigned ? "#059669" : p.isOnline === false ? "#64748B" : "#D97706";
      const marker = L.marker([p.lat, p.lng], {
        icon: createPinIcon(color, `${p.label} · ${dist}km`),
      }).addTo(group);
      marker.bindPopup(`<strong>${p.label}</strong><br/>${p.sublabel || ""}<br/>${dist} km away`);
      if (p.isAssigned) {
        L.polyline(
          [
            [centerLat, centerLng],
            [p.lat, p.lng],
          ],
          { color: "#059669", weight: 2.5, dashArray: "6 5" }
        ).addTo(group);
      }
    }

    for (const stn of stations) {
      const color = stn.status === "AVAILABLE" ? "#0891B2" : "#64748B";
      const m = L.marker([stn.lat, stn.lng], {
        icon: createPinIcon(color, `${stn.name} (${stn.availablePorts} free)`),
      }).addTo(group);
      m.bindPopup(`<strong>${stn.name}</strong><br/>Available Ports: ${stn.availablePorts}`);
    }

    for (const inc of incidents) {
      const color = inc.urgency === "CRITICAL" ? "#DC2626" : "#EA580C";
      L.marker([inc.lat, inc.lng], {
        icon: createPinIcon(color, `${inc.referenceCode} (${inc.urgency})`),
      }).addTo(group);
    }

    map.panTo([centerLat, centerLng], { animate: true });
  }, [centerLat, centerLng, primaryLabel, providers, stations, incidents, interactivePin]);

  return (
    <div
      ref={containerRef}
      className={`w-full overflow-hidden rounded-md border border-slate-200 ${heightClass}`}
    />
  );
}
