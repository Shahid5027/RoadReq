import { NextResponse } from "next/server";
import { z } from "zod";
import {
  hashPassword,
  SESSION_COOKIE_NAME,
  signSessionToken,
  toPublicUser,
} from "@/lib/auth";
import { mutateDb } from "@/lib/store";
import {
  EvConnectorSchema,
  OperatingHoursSchema,
  ProviderTypeSchema,
  ValidServiceIds,
} from "@/lib/validation";
import { User } from "@/types/platform";
import { ChargingStation, ProviderProfile } from "@/types/providers";

const RegisterSchema = z.discriminatedUnion("role", [
  z.object({
    role: z.literal("customer"),
    name: z.string().min(2).max(80),
    email: z.string().email(),
    phone: z.string().min(8).max(20),
    password: z.string().min(6).max(72),
    areaName: z.string().min(2).max(100),
    address: z.string().min(5).max(240),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    locationSource: z.enum(["GPS", "MAP_PIN", "MANUAL"]).default("MAP_PIN"),
  }),
  z.object({
    role: z.literal("provider"),
    fullName: z.string().min(2).max(80),
    email: z.string().email(),
    phone: z.string().min(8).max(20),
    password: z.string().min(6).max(72),
    businessName: z.string().min(2).max(100),
    areaName: z.string().min(2).max(100),
    address: z.string().min(5).max(240),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    providerTypes: z.array(ProviderTypeSchema).min(1),
    services: z.array(z.enum(ValidServiceIds)).min(1),
    serviceRadiusKm: z.number().min(1).max(100).default(15),
    yearsExperience: z.number().min(0).max(60).default(2),
    maxActiveJobs: z.number().int().min(1).max(15).default(3),
    operatingHours: OperatingHoursSchema.optional(),
    evConnectors: z.array(EvConnectorSchema).default([]),
    maxChargingKw: z.number().min(0).max(350).default(0),
    mobileBatteryKwh: z.number().min(0).max(200).default(0),
    fuelTypes: z.array(z.enum(["PETROL", "DIESEL"])).default([]),
    identityDocumentNote: z.string().max(160).optional(),
  }),
]);

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid registration fields" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const now = new Date().toISOString();

    const outcome = await mutateDb("USER_REGISTERED", (db) => {
      const normalizedEmail = data.email.trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === normalizedEmail)) {
        return { error: "An account with this email already exists", status: 409 as const };
      }

      if (data.role === "customer") {
        const userId = `user-cust-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        const newUser: User = {
          id: userId,
          email: normalizedEmail,
          passwordHash: hashPassword(data.password),
          name: data.name.trim(),
          phone: data.phone.trim(),
          role: "customer",
          createdAt: now,
        };
        const customerProfile = {
          userId,
          defaultArea: data.areaName.trim(),
          defaultAddress: data.address.trim(),
          lat: data.lat,
          lng: data.lng,
          savedAddresses: [
            {
              id: `addr-${Date.now()}`,
              label: "Primary",
              areaName: data.areaName.trim(),
              address: data.address.trim(),
              lat: data.lat,
              lng: data.lng,
              isDefault: true,
              source: data.locationSource,
            },
          ],
        };
        db.users.push(newUser);
        db.customerProfiles.push(customerProfile);
        return { user: newUser, customerProfile, providerProfile: null };
      }

      const userId = `user-prov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const providerId = `prov-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const newUser: User = {
        id: userId,
        email: normalizedEmail,
        passwordHash: hashPassword(data.password),
        name: data.fullName.trim(),
        phone: data.phone.trim(),
        role: "provider",
        createdAt: now,
      };

      const hours = data.operatingHours ?? {
        is24x7: true,
        openTime: "00:00",
        closeTime: "23:59",
        activeDays: [0, 1, 2, 3, 4, 5, 6],
      };

      const providerProfile: ProviderProfile = {
        id: providerId,
        userId,
        fullName: data.fullName.trim(),
        phone: data.phone.trim(),
        businessName: data.businessName.trim(),
        logoUrl: "",
        providerTypes: data.providerTypes,
        services: data.services,
        yearsExperience: data.yearsExperience,
        location: {
          areaName: data.areaName.trim(),
          address: data.address.trim(),
          lat: data.lat,
          lng: data.lng,
          updatedAt: now,
        },
        serviceRadiusKm: data.serviceRadiusKm,
        operatingHours: hours,
        capabilities: {
          evConnectors: data.evConnectors,
          maxChargingKw: data.maxChargingKw,
          mobileBatteryKwh: data.mobileBatteryKwh,
          towingTypes: data.providerTypes.includes("towing_operator") ? ["FLATBED", "WHEEL_LIFT"] : [],
          fuelTypes: data.fuelTypes,
          tyreServices: data.providerTypes.includes("tyre_technician")
            ? ["PUNCTURE", "REPLACEMENT", "INFLATION"]
            : [],
          vehicleClasses: ["TWO_WHEELER", "CAR", "SUV"],
        },
        isOnline: true,
        isSuspended: false,
        maxActiveJobs: data.maxActiveJobs,
        approvalStatus: "PENDING",
        identityVerificationStatus: data.identityDocumentNote?.trim() ? "SUBMITTED" : "UNVERIFIED",
        ratingAverage: 0,
        ratingCount: 0,
        completedJobsCount: 0,
        cancelledJobsCount: 0,
        acceptedOffersCount: 0,
        totalOffersCount: 0,
        createdAt: now,
      };

      db.users.push(newUser);
      db.providerProfiles.push(providerProfile);

      if (data.providerTypes.includes("charging_station")) {
        const connectors = (data.evConnectors.length > 0 ? data.evConnectors : ["CCS2", "TYPE_2"] as const)
          .filter((c) => c !== "NONE")
          .map((c) => ({
            type: c,
            powerKw: data.maxChargingKw > 0 ? data.maxChargingKw : c === "CCS2" ? 60 : 22,
            pricePerKwhInr: c === "CCS2" ? 24 : 18,
            totalPorts: 4,
            availablePorts: 4,
          }));
        const station: ChargingStation = {
          id: `stn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          operatorProviderId: providerId,
          operatorName: providerProfile.businessName,
          name: `${providerProfile.businessName} ChargeHop Hub`,
          areaName: providerProfile.location.areaName,
          address: providerProfile.location.address,
          lat: providerProfile.location.lat,
          lng: providerProfile.location.lng,
          connectors,
          operatingHours: hours,
          status: "AVAILABLE",
          amenities: ["Restroom", "24/7 Lighting"],
          updatedAt: now,
        };
        db.chargingStations.push(station);
      }

      return { user: newUser, customerProfile: null, providerProfile };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }

    const token = signSessionToken({
      userId: outcome.user.id,
      role: outcome.user.role,
      iat: Date.now(),
    });

    const res = NextResponse.json(
      {
        user: toPublicUser(outcome.user),
        customerProfile: outcome.customerProfile,
        providerProfile: outcome.providerProfile,
      },
      { status: 201 }
    );

    res.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch {
    return NextResponse.json({ error: "Malformed registration request" }, { status: 400 });
  }
}
