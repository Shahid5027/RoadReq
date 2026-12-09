import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { mutateDb } from "@/lib/store";
import { EvConnectorSchema } from "@/lib/validation";

const PatchStationSchema = z.object({
  status: z.enum(["AVAILABLE", "BUSY", "OFFLINE"]).optional(),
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
    .min(1)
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
    const parsed = PatchStationSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid station update" }, { status: 400 });
    }

    const outcome = await mutateDb("STATION_UPDATED", (db) => {
      const station = db.chargingStations.find((s) => s.id === id);
      if (!station) {
        return { error: "Charging station not found", status: 404 as const };
      }

      const isAdmin = auth.ctx.user.role === "admin";
      const isOwner =
        auth.ctx.providerProfile?.id === station.operatorProviderId;

      if (!isAdmin && !isOwner) {
        return { error: "Access denied", status: 403 as const };
      }

      if (parsed.data.connectors) {
        station.connectors = parsed.data.connectors.map((c) => ({
          ...c,
          availablePorts: Math.min(c.availablePorts, c.totalPorts),
        }));
      }
      if (parsed.data.status) {
        station.status = parsed.data.status;
      } else if (parsed.data.connectors && station.status !== "OFFLINE") {
        const hasPorts = station.connectors.some((c) => c.availablePorts > 0);
        station.status = hasPorts ? "AVAILABLE" : "BUSY";
      }
      station.updatedAt = new Date().toISOString();
      return { station };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Failed to update station" }, { status: 400 });
  }
}
