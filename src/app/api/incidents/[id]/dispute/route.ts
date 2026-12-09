import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { mutateDb } from "@/lib/store";

const CreateDisputeSchema = z.object({
  dispatchId: z.string().optional(),
  reason: z.string().min(3).max(120),
  description: z.string().min(5).max(800),
});

const ResolveDisputeSchema = z.object({
  status: z.enum(["UNDER_REVIEW", "RESOLVED", "DISMISSED"]),
  resolutionNote: z.string().min(3).max(500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["customer", "provider"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = CreateDisputeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid dispute details" }, { status: 400 });
    }

    const outcome = await mutateDb("DISPUTE_OPENED", (db) => {
      const incident = db.incidents.find((inc) => inc.id === id);
      if (!incident) return { error: "Incident not found", status: 404 as const };

      const isCustomer =
        auth.ctx.user.role === "customer" &&
        incident.customerId === auth.ctx.user.id;
      const isAssignedProvider =
        auth.ctx.user.role === "provider" &&
        incident.dispatches.some(
          (d) => d.assignedProviderId === auth.ctx.providerProfile?.id
        );

      if (!isCustomer && !isAssignedProvider) {
        return { error: "Access denied", status: 403 as const };
      }
      if (incident.dispute) {
        return { error: "Dispute already exists for this incident", status: 409 as const };
      }

      const now = new Date().toISOString();
      incident.dispute = {
        id: `disp-${Date.now()}`,
        incidentId: incident.id,
        dispatchId: parsed.data.dispatchId,
        openedByUserId: auth.ctx.user.id,
        openedByRole: auth.ctx.user.role as "customer" | "provider",
        openedByName: auth.ctx.user.name,
        reason: parsed.data.reason.trim(),
        description: parsed.data.description.trim(),
        status: "OPEN",
        createdAt: now,
        updatedAt: now,
      };
      incident.updatedAt = now;
      incident.eventHistory.push({
        id: `evt-${Date.now()}-dispute`,
        incidentId: incident.id,
        actorRole: auth.ctx.user.role,
        actorName: auth.ctx.user.name,
        eventType: "DISPUTE_OPENED",
        message: `Dispute opened: ${parsed.data.reason.trim()}`,
        createdAt: now,
      });

      return { incident };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to open dispute" }, { status: 400 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = ResolveDisputeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid dispute update" }, { status: 400 });
    }

    const outcome = await mutateDb("DISPUTE_UPDATED", (db) => {
      const incident = db.incidents.find((inc) => inc.id === id);
      if (!incident || !incident.dispute) {
        return { error: "Dispute not found", status: 404 as const };
      }
      const now = new Date().toISOString();
      incident.dispute.status = parsed.data.status;
      incident.dispute.resolutionNote = parsed.data.resolutionNote.trim();
      incident.dispute.resolvedByAdminName = auth.ctx.user.name;
      incident.dispute.updatedAt = now;
      incident.updatedAt = now;

      incident.eventHistory.push({
        id: `evt-${Date.now()}-dispute-res`,
        incidentId: incident.id,
        actorRole: "admin",
        actorName: auth.ctx.user.name,
        eventType: "DISPUTE_UPDATED",
        message: `Dispute marked ${parsed.data.status}: ${parsed.data.resolutionNote.trim()}`,
        createdAt: now,
      });

      return { incident };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Failed to update dispute" }, { status: 400 });
  }
}
