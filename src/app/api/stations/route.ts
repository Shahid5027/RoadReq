import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { calculateDistanceKm, isWithinOperatingHours } from "@/lib/geo";
import { getDb, mutateDb } from "@/lib/store";
import { EvConnectorSchema, OperatingHoursSchema } from "@/lib/validation";
import { ChargingStation } from "@/types/providers";

export const dynamic = "force-dynamic";

const CreateStationSchema = z.object({
  name: z.string().min(2).max(100),
  areaName: z.string().min(2).max(100),
  address: z.string().min(4).max(240),
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  connectors: z
    .array(
      z.object({
        type: EvConnectorSchema,
        powerKw: z.number().min(3).max(350),
        pricePerKwhInr: z.number().min(1).max(100),
        totalPorts: z.number().int().min(1).max(32),
        availablePorts: z.number().int().min(0).max(32),
      })
    )
    .min(1),
  operatingHours: OperatingHoursSchema.optional(),
  amenities: z.array(z.string().max(40)).default([]),
});

export async function GET(request: Request) {
  const db = await getDb();
  const { searchParams } = new URL(request.url);
  const connector = searchParams.get("connector")?.trim();
  const onlyAvailable = searchParams.get("available") === "true";
  const lat = Number(searchParams.get("lat"));
  const lng = Number(searchParams.get("lng"));
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);
  const nowMs = Date.now();

  const approvedIds = new Set(
    db.providerProfiles
      .filter((p) => p.approvalStatus === "APPROVED" && !p.isSuspended)
      .map((p) => p.id)
  );

  const stations = db.chargingStations
    .filter((s) => approvedIds.has(s.operatorProviderId))
    .filter((s) =>
      connector && connector !== "ALL"
        ? s.connectors.some((c) => c.type === connector)
        : true
    )
    .filter((s) =>
      onlyAvailable
        ? s.status === "AVAILABLE" &&
          s.connectors.some((c) => c.availablePorts > 0) &&
          isWithinOperatingHours(s.operatingHours, nowMs)
        : true
    )
    .map((s) => ({
      ...s,
      isOpenNow: isWithinOperatingHours(s.operatingHours, nowMs),
      totalAvailablePorts: s.connectors.reduce(
        (sum, c) => sum + c.availablePorts,
        0
      ),
      distanceKm: hasCoords
        ? calculateDistanceKm(lat, lng, s.lat, s.lng)
        : undefined,
    }))
    .sort((a, b) => (a.distanceKm ?? 0) - (b.distanceKm ?? 0));

  return NextResponse.json({ stations });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["provider", "admin"]);
  if (!auth.ok) return auth.response;

  const provider = auth.ctx.providerProfile;
  if (auth.ctx.user.role === "provider" && !provider) {
    return NextResponse.json({ error: "Provider profile missing" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = CreateStationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid station payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const now = new Date().toISOString();
    const operatorId = provider?.id ?? "admin-operator";

    const created = await mutateDb("STATION_CREATED", (db) => {
      const station: ChargingStation = {
        id: `stn-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        operatorProviderId: operatorId,
        operatorName: provider?.businessName || auth.ctx.user.name,
        name: data.name.trim(),
        areaName: data.areaName.trim(),
        address: data.address.trim(),
        lat: data.lat,
        lng: data.lng,
        connectors: data.connectors.map((c) => ({
          ...c,
          availablePorts: Math.min(c.availablePorts, c.totalPorts),
        })),
        operatingHours: data.operatingHours ?? {
          is24x7: true,
          openTime: "00:00",
          closeTime: "23:59",
          activeDays: [0, 1, 2, 3, 4, 5, 6],
        },
        status: data.connectors.some((c) => c.availablePorts > 0)
          ? "AVAILABLE"
          : "BUSY",
        amenities: data.amenities,
        updatedAt: now,
      };
      db.chargingStations.push(station);
      return { station };
    });

    return NextResponse.json(created, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to create station" }, { status: 400 });
  }
}
