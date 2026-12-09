import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { assertValidLifecycleTransition, deriveIncidentStatus } from "@/lib/state-machine";
import { mutateDb, withDispatchLock } from "@/lib/store";

const CancelSchema = z.object({
  dispatchId: z.string().optional(),
  reason: z.string().max(300).optional(),
  confirmInProgress: z.boolean().optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["customer", "admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json().catch(() => ({}));
    const parsed = CancelSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid cancellation payload" }, { status: 400 });
    }

    const result = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        "INCIDENT_CANCELLED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          if (!incident) return { error: "Incident not found", status: 404 as const };

          if (
            auth.ctx.user.role === "customer" &&
            incident.customerId !== auth.ctx.user.id
          ) {
            return { error: "Access denied", status: 403 as const };
          }

          const targets = parsed.data.dispatchId
            ? incident.dispatches.filter((d) => d.id === parsed.data.dispatchId)
            : incident.dispatches.filter(
                (d) =>
                  d.status !== "COMPLETED" &&
                  d.status !== "CUSTOMER_CANCELLED"
              );

          if (targets.length === 0) {
            return { error: "No cancellable dispatches found", status: 409 as const };
          }

          if (
            targets.some((d) => d.status === "IN_PROGRESS") &&
            !parsed.data.confirmInProgress
          ) {
            return {
              error: "Service is already in progress. Confirm cancellation to proceed.",
              status: 409 as const,
            };
          }

          const nowMs = Date.now();
          const nowIso = new Date(nowMs).toISOString();
          const reason = parsed.data.reason?.trim() || "Cancelled by customer";

          for (const dispatch of targets) {
            const prev = dispatch.status;
            assertValidLifecycleTransition(prev, "CUSTOMER_CANCELLED");
            dispatch.status = "CUSTOMER_CANCELLED";
            dispatch.currentOfferProviderId = null;
            dispatch.currentOfferRank = null;
            dispatch.cancellationReason = reason;
            dispatch.updatedAt = nowIso;

            for (const offer of dispatch.offers) {
              if (offer.status === "PENDING" || offer.status === "OFFERED") {
                offer.status = "CANCELLED";
              }
            }

            if (dispatch.assignedProviderId) {
              const prov = db.providerProfiles.find(
                (p) => p.id === dispatch.assignedProviderId
              );
              if (prov) {
                db.notifications.unshift({
                  id: `notif-${nowMs}-${prov.userId}`,
                  userId: prov.userId,
                  title: "Dispatch Cancelled",
                  message: `${incident.referenceCode} was cancelled (${reason}).`,
                  incidentId: incident.id,
                  dispatchId: dispatch.id,
                  read: false,
                  createdAt: nowIso,
                });
              }
            }

            const evt = {
              id: `evt-${nowMs}-${dispatch.id}`,
              incidentId: incident.id,
              dispatchId: dispatch.id,
              actorRole: auth.ctx.user.role,
              actorId: auth.ctx.user.id,
              actorName: auth.ctx.user.name,
              eventType: "CUSTOMER_CANCELLED",
              fromStatus: prev,
              toStatus: "CUSTOMER_CANCELLED" as const,
              message: `Cancelled by ${auth.ctx.user.name} (${reason}).`,
              createdAt: nowIso,
            };
            dispatch.eventHistory.push(evt);
            incident.eventHistory.push(evt);
          }

          incident.status = deriveIncidentStatus(incident.dispatches);
          if (
            incident.status === "CUSTOMER_CANCELLED" &&
            incident.payment.status === "PAID"
          ) {
            incident.payment.status = "REFUNDED";
          }
          incident.updatedAt = nowIso;

          db.activityLogs.unshift({
            id: `evt-${nowMs}-cancel`,
            incidentId: incident.id,
            actorRole: auth.ctx.user.role,
            actorName: auth.ctx.user.name,
            eventType: "INCIDENT_CANCELLED",
            message: `${incident.referenceCode} cancelled (${reason})`,
            createdAt: nowIso,
          });

          return { incident };
        },
        id
      )
    );

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Cancellation failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
