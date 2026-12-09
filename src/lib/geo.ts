import { OperatingHours } from "@/types/providers";
import { UrgencyLevel } from "@/types/incidents";

export interface ServiceHubArea {
  id: string;
  name: string;
  addressSample: string;
  lat: number;
  lng: number;
}

export const DEFAULT_HUB_COORDS = {
  areaName: "Koramangala",
  address: "80 Feet Road, 4th Block, Koramangala, Bengaluru 560034",
  lat: 12.9352,
  lng: 77.6245,
};

export const SERVICE_HUB_AREAS: ServiceHubArea[] = [
  {
    id: "koramangala",
    name: "Koramangala",
    addressSample: "4th Block, 80 Feet Road, Koramangala, Bengaluru 560034",
    lat: 12.9352,
    lng: 77.6245,
  },
  {
    id: "hsr-layout",
    name: "HSR Layout",
    addressSample: "27th Main Road, Sector 1, HSR Layout, Bengaluru 560102",
    lat: 12.9121,
    lng: 77.6446,
  },
  {
    id: "indiranagar",
    name: "Indiranagar",
    addressSample: "100 Feet Road, HAL 2nd Stage, Indiranagar, Bengaluru 560038",
    lat: 12.9784,
    lng: 77.6408,
  },
  {
    id: "whitefield",
    name: "Whitefield",
    addressSample: "ITPL Main Road, Whitefield, Bengaluru 560066",
    lat: 12.9698,
    lng: 77.75,
  },
  {
    id: "electronic-city",
    name: "Electronic City",
    addressSample: "Hosur Road, Phase 1, Electronic City, Bengaluru 560100",
    lat: 12.8452,
    lng: 77.6602,
  },
  {
    id: "jayanagar",
    name: "Jayanagar",
    addressSample: "11th Main, 4th Block, Jayanagar, Bengaluru 560011",
    lat: 12.925,
    lng: 77.5938,
  },
  {
    id: "marathahalli",
    name: "Marathahalli",
    addressSample: "Outer Ring Road, Marathahalli, Bengaluru 560037",
    lat: 12.9591,
    lng: 77.6974,
  },
];

export function calculateDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const earthRadiusKm = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(earthRadiusKm * c * 10) / 10;
}

export function estimateEtaMinutes(
  distanceKm: number,
  urgency: UrgencyLevel,
  isStation = false
): number {
  if (isStation) {
    return Math.max(4, Math.round((distanceKm / 28) * 60));
  }
  const speedKmh = urgency === "CRITICAL" ? 30 : urgency === "HIGH" ? 26 : 22;
  const prepMinutes = urgency === "CRITICAL" ? 3 : 5;
  return Math.max(5, Math.round((distanceKm / speedKmh) * 60 + prepMinutes));
}

function parseMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((v) => Number(v));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

export function isWithinOperatingHours(
  hours: OperatingHours,
  nowMs: number
): boolean {
  if (hours.is24x7) return true;
  const dt = new Date(nowMs);
  const day = dt.getDay();
  if (!hours.activeDays.includes(day)) return false;

  const currentMins = dt.getHours() * 60 + dt.getMinutes();
  const openMins = parseMinutes(hours.openTime);
  const closeMins = parseMinutes(hours.closeTime);

  if (openMins === closeMins) return true;
  if (openMins < closeMins) {
    return currentMins >= openMins && currentMins <= closeMins;
  }
  return currentMins >= openMins || currentMins <= closeMins;
}
