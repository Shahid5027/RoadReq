import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { getServiceName } from "@/lib/services";
import { mutateDb, withDispatchLock } from "@/lib/store";

const InitialQuoteSchema = z.object({
  labourChargesInr: z.number().min(0).max(100000),
  materialChargesInr: z.number().min(0).max(100000),
  additionalChargesInr: z.number().min(0).max(100000).default(0),
  breakdownNotes: z.string().min(3).max(400),
});

const QuoteActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("accept"), note: z.string().max(240).optional() }),
  z.object({ action: z.literal("reject"), note: z.string().max(240).optional() }),
  z.object({
    action: z.literal("counter"),
    totalAmountInr: z.number().min(100).max(200000),
    note: z.string().max(240).optional(),
  }),
  z.object({
    action: z.literal("revise"),
    labourChargesInr: z.number().min(0).max(100000),
    materialChargesInr: z.number().min(0).max(100000),
    additionalChargesInr: z.number().min(0).max(100000).default(0),
    note: z.string().min(2).max(240),
  }),
]);

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["provider"]);
  if (!auth.ok) return auth.response;

  const { id, dispatchId } = await context.params;
  const providerId = auth.ctx.providerProfile?.id;
  if (!providerId) return NextResponse.json({ error: "Provider missing" }, { status: 403 });

  try {
    const body = await request.json();
    const parsed = InitialQuoteSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quote breakdown" }, { status: 400 });
    }

    const total =
      Math.round(parsed.data.labourChargesInr) +
      Math.round(parsed.data.materialChargesInr) +
      Math.round(parsed.data.additionalChargesInr);
    if (total < 100) {
      return NextResponse.json({ error: "Quote total must be at least ₹100" }, { status: 400 });
    }

    const outcome = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        "QUOTE_SUBMITTED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          const dispatch = incident?.dispatches.find((d) => d.id === dispatchId);
          if (!incident || !dispatch) {
            return { error: "Dispatch not found", status: 404 as const };
          }
          if (dispatch.assignedProviderId !== providerId) {
            return { error: "Assigned provider only", status: 403 as const };
          }
          if (dispatch.quote?.status === "APPROVED") {
            return { error: "Quote already approved", status: 409 as const };
          }

          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();
          const actorName = auth.ctx.providerProfile?.businessName || auth.ctx.user.name;

          dispatch.quote = {
            id: `quote-${dispatch.id}-${nowMs}`,
            dispatchId: dispatch.id,
            providerId,
            labourChargesInr: Math.round(parsed.data.labourChargesInr),
            materialChargesInr: Math.round(parsed.data.materialChargesInr),
            additionalChargesInr: Math.round(parsed.data.additionalChargesInr),
            amountInr: total,
            breakdownNotes: parsed.data.breakdownNotes.trim(),
            validUntil: new Date(nowMs + 24 * 3600 * 1000).toISOString(),
            status: "PENDING",
            awaitingResponseFrom: "customer",
            negotiationHistory: [
              ...(dispatch.quote?.negotiationHistory ?? []),
              {
                id: `off-${nowMs}`,
                round: (dispatch.quote?.negotiationHistory.length ?? 0) + 1,
                offeredBy: "provider",
                actorName,
                action: "INITIAL_QUOTE",
                labourChargesInr: Math.round(parsed.data.labourChargesInr),
                materialChargesInr: Math.round(parsed.data.materialChargesInr),
                additionalChargesInr: Math.round(parsed.data.additionalChargesInr),
                totalAmountInr: total,
                note: parsed.data.breakdownNotes.trim(),
                createdAt: now,
              },
            ],
            createdAt: dispatch.quote?.createdAt ?? now,
            updatedAt: now,
          };
          dispatch.updatedAt = now;
          incident.updatedAt = now;
          incident.eventHistory.push({
            id: `evt-${nowMs}`,
            incidentId: incident.id,
            dispatchId: dispatch.id,
            actorRole: "provider",
            actorName,
            eventType: "QUOTE_SUBMITTED",
            message: `${actorName} submitted itemized quote of ₹${total}.`,
            createdAt: now,
          });
          return { incident, dispatch };
        },
        id
      )
    );

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Failed to submit quote" }, { status: 400 });
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["customer", "provider"]);
  if (!auth.ok) return auth.response;

  const { id, dispatchId } = await context.params;
  const role = auth.ctx.user.role as "customer" | "provider";

  try {
    const body = await request.json();
    const parsed = QuoteActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid quote action" }, { status: 400 });
    }
    const data = parsed.data;

    const outcome = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        "QUOTE_UPDATED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          const dispatch = incident?.dispatches.find((d) => d.id === dispatchId);
          if (!incident || !dispatch || !dispatch.quote) {
            return { error: "Quote not found", status: 404 as const };
          }
          const isCust = role === "customer" && incident.customerId === auth.ctx.user.id;
          const isProv =
            role === "provider" &&
            auth.ctx.providerProfile?.id === dispatch.assignedProviderId;
          if (!isCust && !isProv) {
            return { error: "Access denied", status: 403 as const };
          }
          if (dispatch.quote.status === "APPROVED") {
            return { error: "Quote already locked", status: 409 as const };
          }
          if (
            data.action !== "reject" &&
            dispatch.quote.awaitingResponseFrom !== role
          ) {
            return { error: "Awaiting counterparty response", status: 409 as const };
          }

          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();
          const actorName =
            role === "provider"
              ? auth.ctx.providerProfile?.businessName || auth.ctx.user.name
              : auth.ctx.user.name;
          const q = dispatch.quote;
          const round = q.negotiationHistory.length + 1;

          if (data.action === "accept") {
            q.status = "APPROVED";
            q.awaitingResponseFrom = null;
            q.respondedAt = now;
            dispatch.fare.totalInr = q.amountInr;
            dispatch.fare.partsOrEnergyInr = q.materialChargesInr;
            incident.payment.lineItems = incident.dispatches.map((d) => ({
              dispatchId: d.id,
              serviceName: getServiceName(d.serviceId),
              amountInr: d.quote?.status === "APPROVED" ? d.quote.amountInr : d.fare.totalInr,
            }));
            incident.payment.amountInr = incident.payment.lineItems.reduce(
              (s, x) => s + x.amountInr,
              0
            );
            q.negotiationHistory.push({
              id: `off-${nowMs}`,
              round,
              offeredBy: role,
              actorName,
              action: "ACCEPTED",
              labourChargesInr: q.labourChargesInr,
              materialChargesInr: q.materialChargesInr,
              additionalChargesInr: q.additionalChargesInr,
              totalAmountInr: q.amountInr,
              note: data.note?.trim() || `Approved ₹${q.amountInr}`,
              createdAt: now,
            });
          } else if (data.action === "reject") {
            q.status = "REJECTED";
            q.awaitingResponseFrom = null;
            q.respondedAt = now;
          } else if (data.action === "counter") {
            if (role !== "customer") return { error: "Customer only", status: 403 as const };
            q.status = "NEGOTIATING";
            q.amountInr = Math.round(data.totalAmountInr);
            q.awaitingResponseFrom = "provider";
            q.negotiationHistory.push({
              id: `off-${nowMs}`,
              round,
              offeredBy: "customer",
              actorName,
              action: "COUNTER_OFFER",
              labourChargesInr: q.amountInr,
              materialChargesInr: 0,
              additionalChargesInr: 0,
              totalAmountInr: q.amountInr,
              note: data.note?.trim() || `Counter-offer ₹${q.amountInr}`,
              createdAt: now,
            });
          } else if (data.action === "revise") {
            if (role !== "provider") return { error: "Provider only", status: 403 as const };
            const revTotal =
              Math.round(data.labourChargesInr) +
              Math.round(data.materialChargesInr) +
              Math.round(data.additionalChargesInr);
            q.status = "NEGOTIATING";
            q.labourChargesInr = Math.round(data.labourChargesInr);
            q.materialChargesInr = Math.round(data.materialChargesInr);
            q.additionalChargesInr = Math.round(data.additionalChargesInr);
            q.amountInr = revTotal;
            q.breakdownNotes = data.note.trim();
            q.awaitingResponseFrom = "customer";
            q.negotiationHistory.push({
              id: `off-${nowMs}`,
              round,
              offeredBy: "provider",
              actorName,
              action: "REVISED_QUOTE",
              labourChargesInr: q.labourChargesInr,
              materialChargesInr: q.materialChargesInr,
              additionalChargesInr: q.additionalChargesInr,
              totalAmountInr: revTotal,
              note: data.note.trim(),
              createdAt: now,
            });
          }

          q.updatedAt = now;
          dispatch.updatedAt = now;
          incident.updatedAt = now;
          return { incident, dispatch };
        },
        id
      )
    );

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Quote negotiation failed" }, { status: 400 });
  }
}
