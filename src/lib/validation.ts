import { z } from "zod";
import { SERVICE_CATALOG } from "@/lib/services";
import { ServiceCategoryId } from "@/types/services";

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ValidServiceIds = SERVICE_CATALOG.map((s) => s.id) as [
  ServiceCategoryId,
  ...ServiceCategoryId[],
];

export const MediaPayloadSchema = z.object({
  id: z.string(),
  name: z.string().max(240),
  mimeType: z.string().max(100),
  sizeBytes: z.number().min(1).max(MAX_UPLOAD_BYTES),
  kind: z.enum(["image", "video"]),
  url: z.string().min(1).max(2048),
  storagePath: z.string().min(1).max(512),
  storageBackend: z.enum(["SUPABASE_STORAGE", "LOCAL_DISK"]),
  uploadedByUserId: z.string(),
  createdAt: z.string(),
});

export const OperatingHoursSchema = z.object({
  is24x7: z.boolean().default(true),
  openTime: z.string().regex(/^\d{2}:\d{2}$/).default("00:00"),
  closeTime: z.string().regex(/^\d{2}:\d{2}$/).default("23:59"),
  activeDays: z.array(z.number().int().min(0).max(6)).default([0, 1, 2, 3, 4, 5, 6]),
});

export const ProviderTypeSchema = z.enum([
  "mechanic",
  "towing_operator",
  "tyre_technician",
  "battery_provider",
  "fuel_delivery",
  "mobile_ev_operator",
  "charging_station",
]);

export const EvConnectorSchema = z.enum([
  "CCS2",
  "TYPE_2",
  "CHADEMO",
  "GBT",
  "NONE",
]);
