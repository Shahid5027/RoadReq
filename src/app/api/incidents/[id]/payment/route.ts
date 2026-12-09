import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { getServiceName } from "@/lib/services";
import { mutateDb } from "@/lib/store";

const PaymentSchema = z.object({
  method: z.enum(["UPI", "CARD", "WALLET", "CASH"]),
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
    const parsed = PaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment method" }, { status: 400 });
    }

    const outcome = await mutateDb("PAYMENT_SETTLED", (db) => {
      const incident = db.incidents.find((inc) => inc.id === id);
      if (!incident) return { error: "Incident not found", status: 404 as const };
      if (incident.customerId !== auth.ctx.user.id) {
        return { error: "Access denied", status: 403 as const };
      }
      if (incident.payment.status === "PAID") {
        return { error: "Incident already paid", status: 409 as const };
      }

      const now = new Date().toISOString();
      const lineItems = incident.dispatches
        .filter((d) => d.status !== "CUSTOMER_CANCELLED")
        .map((d) => ({
          dispatchId: d.id,
          serviceName: getServiceName(d.serviceId),
          amountInr: d.quote?.status === "APPROVED" ? d.quote.amountInr : d.fare.totalInr,
        }));

      const total = lineItems.reduce((sum, item) => sum + item.amountInr, 0);
      incident.payment = {
        ...incident.payment,
        lineItems,
        amountInr: total,
        method: parsed.data.method,
        status: "PAID",
        paidAt: now,
      };
      incident.updatedAt = now;
      incident.eventHistory.push({
        id: `evt-${Date.now()}-pay`,
        incidentId: incident.id,
        actorRole: "customer",
        actorId: auth.ctx.user.id,
        actorName: auth.ctx.user.name,
        eventType: "PAYMENT_PAID",
        message: `Payment of ₹${total} settled via ${parsed.data.method}.`,
        createdAt: now,
      });

      return { incident };
    });

    if ("error" in outcome) {
      return NextResponse.json({ error: outcome.error }, { status: outcome.status });
    }
    return NextResponse.json(outcome);
  } catch {
    return NextResponse.json({ error: "Payment update failed" }, { status: 400 });
  }
}
