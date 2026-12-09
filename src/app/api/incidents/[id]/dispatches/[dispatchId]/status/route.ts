import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { cancelDispatchByProvider, requeueDispatch } from "@/lib/dispatch/actions";
import { calculateDistanceKm, estimateEtaMinutes } from "@/lib/geo";
import { getServiceName } from "@/lib/services";
import { assertValidLifecycleTransition, deriveIncidentStatus } from "@/lib/state-machine";
import { mutateDb, withDispatchLock } from "@/lib/store";
import { IncidentLifecycleStatus } from "@/types/incidents";

const StatusSchema = z.object({
  action: z.enum([
    "en_route",
    "arrived",
    "start",
    "complete",
    "release",
    "requeue",
    "update_location",
    "mark_failed",
  ]),
  reason: z.string().max(240).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const ACTION_TO_STATUS: Partial<Record<string, IncidentLifecycleStatus>> = {
  en_route: "PROVIDER_EN_ROUTE",
  arrived: "ARRIVED",
  start: "IN_PROGRESS",
  complete: "COMPLETED",
  mark_failed: "FAILED",
};

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["customer", "provider", "admin"]);
  if (!auth.ok) return auth.response;

  const { id, dispatchId } = await context.params;

  try {
    const body = await request.json();
    const parsed = StatusSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid status action" }, { status: 400 });
    }

    const { action, reason, lat, lng } = parsed.data;

    const result = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        "DISPATCH_STATUS_UPDATED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          if (!incident) return { error: "Incident not found", status: 404 as const };

          const dispatch = incident.dispatches.find((d) => d.id === dispatchId);
          if (!dispatch) return { error: "Dispatch not found", status: 404 as const };

          const isCustomer =
            auth.ctx.user.role === "customer" &&
            incident.customerId === auth.ctx.user.id;
          const isAssignedProvider =
            auth.ctx.user.role === "provider" &&
            auth.ctx.providerProfile?.id === dispatch.assignedProviderId;
          const isAdmin = auth.ctx.user.role === "admin";

          if (!isCustomer && !isAssignedProvider && !isAdmin) {
            return { error: "Access denied", status: 403 as const };
          }

          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();

          if (action === "requeue") {
            if (!isCustomer && !isAdmin) {
              return { error: "Customer or admin only", status: 403 as const };
            }
            const reqOutcome = requeueDispatch({
              dispatch,
              incident,
              db,
              nowMs,
              actorRole: isAdmin ? "admin" : "customer",
              actorName: auth.ctx.user.name,
            });
            if (!reqOutcome.ok) {
              return { error: reqOutcome.error, status: reqOutcome.status };
            }
            return { incident, dispatch };
          }

          if (!isAssignedProvider && !isAdmin) {
            return { error: "Assigned provider only", status: 403 as const };
          }

          if (action === "release") {
            const prov = db.providerProfiles.find(
              (p) => p.id === dispatch.assignedProviderId
            );
            if (!prov) return { error: "Provider missing", status: 404 as const };
            const rel = cancelDispatchByProvider({
              dispatch,
              incident,
              provider: prov,
              reason,
              autoRequeue: true,
              db,
              nowMs,
            });
            if (!rel.ok) return { error: rel.error, status: rel.status };
            return { incident, dispatch };
          }

          if (action === "update_location") {
            if (typeof lat !== "number" || typeof lng !== "number") {
              return { error: "Coordinates required", status: 400 as const };
            }
            dispatch.providerLiveLocation = { lat, lng, updatedAt: nowIso };
            const distKm = calculateDistanceKm(
              incident.location.lat,
              incident.location.lng,
              lat,
              lng
            );
            dispatch.etaMinutes =
              dispatch.status === "ARRIVED" || dispatch.status === "IN_PROGRESS"
                ? 0
                : estimateEtaMinutes(distKm, incident.urgency);
            dispatch.updatedAt = nowIso;
            return { incident, dispatch };
          }

          const targetStatus = ACTION_TO_STATUS[action];
          if (!targetStatus) {
            return { error: "Unsupported status transition", status: 400 as const };
          }

          if (action === "complete" && dispatch.quote && dispatch.quote.status !== "APPROVED") {
            return {
              error: "Customer approval on revised quote is required before completing",
              status: 409 as const,
            };
          }

          const prev = dispatch.status;
          assertValidLifecycleTransition(prev, targetStatus);
          dispatch.status = targetStatus;
          if (targetStatus === "ARRIVED" || targetStatus === "IN_PROGRESS") {
            dispatch.etaMinutes = 0;
          }
          if (targetStatus === "FAILED") {
            dispatch.failureReason = reason?.trim() || "Service execution failed";
          }
          if (targetStatus === "COMPLETED" && dispatch.assignedProviderId) {
            const vp = db.providerProfiles.find(
              (p) => p.id === dispatch.assignedProviderId
            );
            if (vp) vp.completedJobsCount += 1;
          }
          dispatch.updatedAt = nowIso;

          const svcName = getServiceName(dispatch.serviceId);
          const actorName = dispatch.assignedBusinessName || auth.ctx.user.name;
          const evt = {
            id: `evt-${nowMs}`,
            incidentId: incident.id,
            dispatchId: dispatch.id,
            actorRole: auth.ctx.user.role,
            actorId: auth.ctx.user.id,
            actorName,
            eventType: targetStatus,
            fromStatus: prev,
            toStatus: targetStatus,
            message: `${actorName} marked ${svcName} as ${targetStatus.replaceAll("_", " ")}.`,
            createdAt: nowIso,
          };
          dispatch.eventHistory.push(evt);
          incident.eventHistory.push(evt);
          db.activityLogs.unshift(evt);

          db.notifications.unshift({
            id: `notif-${nowMs}-${incident.customerId}`,
            userId: incident.customerId,
            title: `${svcName} Update`,
            message: evt.message,
            incidentId: incident.id,
            dispatchId: dispatch.id,
            read: false,
            createdAt: nowIso,
          });

          incident.status = deriveIncidentStatus(incident.dispatches);
          incident.updatedAt = nowIso;
          return { incident, dispatch };
        },
        id
      )
    );

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Status update failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
