import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { mutateDb } from "@/lib/store";
import {
  EvConnectorSchema,
  OperatingHoursSchema,
  ProviderTypeSchema,
  ValidServiceIds,
} from "@/lib/validation";

const PatchProviderSchema = z.object({
  isOnline: z.boolean().optional(),
  maxActiveJobs: z.number().int().min(1).max(15).optional(),
  businessName: z.string().min(2).max(100).optional(),
  serviceRadiusKm: z.number().min(1).max(100).optional(),
  providerTypes: z.array(ProviderTypeSchema).min(1).optional(),
  services: z.array(z.enum(ValidServiceIds)).min(1).optional(),
  operatingHours: OperatingHoursSchema.optional(),
  capabilities: z
    .object({
      evConnectors: z.array(EvConnectorSchema).optional(),
      maxChargingKw: z.number().min(0).max(350).optional(),
      mobileBatteryKwh: z.number().min(0).max(200).optional(),
      fuelTypes: z.array(z.enum(["PETROL", "DIESEL"])).optional(),
      vehicleClasses: z
        .array(z.enum(["TWO_WHEELER", "CAR", "SUV", "LIGHT_COMMERCIAL"]))
        .optional(),
    })
    .optional(),
  location: z
    .object({
      areaName: z.string().min(2).max(100),
      address: z.string().min(4).max(240),
      lat: z.number().min(-90).max(90),
      lng: z.number().min(-180).max(180),
    })
    .optional(),
  approvalStatus: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
  isSuspended: z.boolean().optional(),
  identityVerificationStatus: z
    .enum(["UNVERIFIED", "SUBMITTED", "VERIFIED"])
    .optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["provider", "admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = PatchProviderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid provider update" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const isAdmin = auth.ctx.user.role === "admin";
    const isSelf =
      auth.ctx.user.role === "provider" && auth.ctx.providerProfile?.id === id;

    if (!isAdmin && !isSelf) {
      return NextResponse.json({ error: "Access denied" }, { status: 403 });
    }

    if (
      (data.approvalStatus ||
        typeof data.isSuspended === "boolean" ||
        data.identityVerificationStatus) &&
      !isAdmin
    ) {
      return NextResponse.json(
        { error: "Only Admin can modify approval, suspension, or verification" },
        { status: 403 }
      );
    }

    const outcome = await mutateDb("PROVIDER_UPDATED", (db) => {
      const provider = db.providerProfiles.find((p) => p.id === id);
      if (!provider) {
        return { error: "Provider not found", status: 404 as const };
      }

      const now = new Date().toISOString();
      if (typeof data.isOnline === "boolean") provider.isOnline = data.isOnline;
      if (typeof data.maxActiveJobs === "number") {
        provider.maxActiveJobs = data.maxActiveJobs;
      }
      if (data.businessName) provider.businessName = data.businessName.trim();
      if (typeof data.serviceRadiusKm === "number") {
        provider.serviceRadiusKm = data.serviceRadiusKm;
      }
      if (data.providerTypes) provider.providerTypes = data.providerTypes;
      if (data.services) provider.services = data.services;
      if (data.operatingHours) provider.operatingHours = data.operatingHours;
      if (data.capabilities) {
        provider.capabilities = {
          ...provider.capabilities,
          ...data.capabilities,
        };
      }
      if (data.location) {
        provider.location = {
          areaName: data.location.areaName.trim(),
          address: data.location.address.trim(),
          lat: data.location.lat,
          lng: data.location.lng,
          updatedAt: now,
        };
      }
      if (data.approvalStatus && isAdmin) {
        provider.approvalStatus = data.approvalStatus;
        if (
          data.approvalStatus === "APPROVED" &&
          provider.identityVerificationStatus !== "VERIFIED"
        ) {
          provider.identityVerificationStatus = "VERIFIED";
        }
      }
      if (typeof data.isSuspended === "boolean" && isAdmin) {
        provider.isSuspended = data.isSuspended;
      }
      if (data.identityVerificationStatus && isAdmin) {
        provider.identityVerificationStatus = data.identityVerificationStatus;
      }

      return { provider };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Failed to update provider" }, { status: 400 });
  }
}
