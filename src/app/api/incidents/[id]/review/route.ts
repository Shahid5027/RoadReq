import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { mutateDb } from "@/lib/store";

const ReviewSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().min(2).max(500),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await requireAuth(["customer"]);
  if (!auth.ok) return auth.response;

  const { id } = await context.params;

  try {
    const body = await request.json();
    const parsed = ReviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Provide rating (1-5) and comment" }, { status: 400 });
    }

    const outcome = await mutateDb("REVIEW_SUBMITTED", (db) => {
      const incident = db.incidents.find((inc) => inc.id === id);
      if (!incident) return { error: "Incident not found", status: 404 as const };
      if (incident.customerId !== auth.ctx.user.id) {
        return { error: "Access denied", status: 403 as const };
      }
      if (incident.status !== "COMPLETED") {
        return { error: "Only completed incidents can be rated", status: 409 as const };
      }
      if (incident.review) {
        return { error: "Incident already reviewed", status: 409 as const };
      }

      const now = new Date().toISOString();
      incident.review = {
        id: `rev-${incident.id}`,
        incidentId: incident.id,
        customerId: auth.ctx.user.id,
        rating: parsed.data.rating,
        comment: parsed.data.comment.trim(),
        createdAt: now,
      };

      const ratedProviderIds = new Set(
        incident.dispatches
          .map((d) => d.assignedProviderId)
          .filter((pid): pid is string => Boolean(pid))
      );

      for (const pid of ratedProviderIds) {
        const prov = db.providerProfiles.find((p) => p.id === pid);
        if (!prov) continue;
        const totalScore = prov.ratingAverage * prov.ratingCount + parsed.data.rating;
        prov.ratingCount += 1;
        prov.ratingAverage = Math.round((totalScore / prov.ratingCount) * 10) / 10;
      }

      incident.updatedAt = now;
      incident.eventHistory.push({
        id: `evt-${Date.now()}-rev`,
        incidentId: incident.id,
        actorRole: "customer",
        actorId: auth.ctx.user.id,
        actorName: auth.ctx.user.name,
        eventType: "RATED",
        message: `Customer submitted a ${parsed.data.rating}/5 rating.`,
        createdAt: now,
      });

      return { incident };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to submit review" }, { status: 400 });
  }
}
