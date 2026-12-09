import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import {
  getConfiguredPriorityWindowMs,
  initializeDispatchMatching,
} from "@/lib/dispatch/engine";
import { buildDispatchFare } from "@/lib/dispatch/scoring";
import { sanitizeIncidentForRole } from "@/lib/privacy";
import { getServiceDefinition, getServiceName } from "@/lib/services";
import { deriveIncidentStatus } from "@/lib/state-machine";
import { mutateDb } from "@/lib/store";
import {
  EvConnectorSchema,
  MediaPayloadSchema,
  ValidServiceIds,
} from "@/lib/validation";
import { Incident, ServiceDispatch } from "@/types/incidents";
import { AIDiagnosis } from "@/types/platform";

export const dynamic = "force-dynamic";

const CreateIncidentSchema = z.object({
  title: z.string().min(3).max(160),
  description: z.string().min(4).max(1500),
  services: z.array(z.enum(ValidServiceIds)).min(1).max(4),
  urgency: z.enum(["STANDARD", "HIGH", "CRITICAL"]).default("HIGH"),
  vehicle: z.object({
    vehicleClass: z
      .enum(["TWO_WHEELER", "CAR", "SUV", "LIGHT_COMMERCIAL"])
      .default("CAR"),
    fuelType: z
      .enum(["PETROL", "DIESEL", "EV", "HYBRID", "CNG"])
      .default("PETROL"),
    makeModel: z.string().min(2).max(80),
    plateNumber: z.string().min(2).max(24),
    evConnector: EvConnectorSchema.default("NONE"),
    batteryPercent: z.number().min(0).max(100).optional(),
  }),
  location: z.object({
    areaName: z.string().min(2).max(100),
    address: z.string().min(4).max(240),
    lat: z.number().min(-90).max(90),
    lng: z.number().min(-180).max(180),
    source: z.enum(["GPS", "MAP_PIN", "MANUAL"]).default("MAP_PIN"),
    landmark: z.string().max(120).optional(),
  }),
  media: z.array(MediaPayloadSchema).max(5).default([]),
  diagnosis: z.custom<AIDiagnosis>().optional(),
});

export async function GET() {
  const auth = await requireAuth();
  if (!auth.ok) return auth.response;

  const { db, user, providerProfile } = auth.ctx;
  const visible = db.incidents
    .map((inc) => sanitizeIncidentForRole(inc, user.role, user.id, providerProfile))
    .filter((inc): inc is Incident => inc !== null)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return NextResponse.json({
    incidents: visible,
    serverNowMs: Date.now(),
    version: db.version,
    lastUpdatedAt: db.lastUpdatedAt,
  });
}

export async function POST(request: Request) {
  const auth = await requireAuth(["customer"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = CreateIncidentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid incident payload" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const uniqueServices = Array.from(new Set(data.services));
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const incidentId = `inc-${nowMs}-${Math.random().toString(36).slice(2, 6)}`;
    const referenceCode = `RR-${String(nowMs).slice(-6)}`;

    const created = await mutateDb(
      "INCIDENT_CREATED",
      (db) => {
        const windowMs = getConfiguredPriorityWindowMs(db);
        const dispatches: ServiceDispatch[] = uniqueServices.map((svcId, idx) => {
          const def = getServiceDefinition(svcId);
          return {
            id: `dsp-${nowMs}-${idx + 1}`,
            incidentId,
            serviceId: svcId,
            division: def.division,
            status: "CREATED",
            priorityWindowMs: windowMs,
            currentOfferRank: null,
            currentOfferProviderId: null,
            rejectedProviderIds: [],
            offers: [],
            assignedProviderId: null,
            etaMinutes: null,
            fare: buildDispatchFare(svcId, 0, data.urgency),
            quote: null,
            consultation: null,
            eventHistory: [],
            createdAt: nowIso,
            updatedAt: nowIso,
          };
        });

        const incident: Incident = {
          id: incidentId,
          referenceCode,
          customerId: auth.ctx.user.id,
          customerName: auth.ctx.user.name,
          customerPhone: auth.ctx.user.phone,
          title: data.title.trim(),
          description: data.description.trim(),
          urgency: data.urgency,
          vehicle: {
            ...data.vehicle,
            makeModel: data.vehicle.makeModel.trim(),
            plateNumber: data.vehicle.plateNumber.trim().toUpperCase(),
          },
          location: data.location,
          media: data.media,
          diagnosis: data.diagnosis
            ? { ...data.diagnosis, id: `diag-${incidentId}`, incidentId }
            : null,
          dispatches,
          status: "CREATED",
          payment: {
            id: `pay-${nowMs}`,
            incidentId,
            customerId: auth.ctx.user.id,
            amountInr: 0,
            lineItems: [],
            method: "UPI",
            status: "PENDING",
            transactionRef: `TXN-${referenceCode}`,
            createdAt: nowIso,
          },
          review: null,
          dispute: null,
          eventHistory: [
            {
              id: `evt-${nowMs}-init`,
              incidentId,
              actorRole: "customer",
              actorId: auth.ctx.user.id,
              actorName: auth.ctx.user.name,
              eventType: "INCIDENT_CREATED",
              toStatus: "CREATED",
              message: `Incident ${referenceCode} created with ${uniqueServices.length} service dispatch(es).`,
              createdAt: nowIso,
            },
          ],
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        for (const dispatch of incident.dispatches) {
          initializeDispatchMatching(dispatch, incident, db, nowMs);
        }

        incident.payment.lineItems = incident.dispatches.map((d) => ({
          dispatchId: d.id,
          serviceName: getServiceName(d.serviceId),
          amountInr: d.fare.totalInr,
        }));
        incident.payment.amountInr = incident.payment.lineItems.reduce(
          (sum, item) => sum + item.amountInr,
          0
        );
        incident.status = deriveIncidentStatus(incident.dispatches);

        db.incidents.unshift(incident);
        db.activityLogs.unshift(incident.eventHistory[0]);

        return { incident };
      },
      incidentId
    );

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Failed to create incident";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
