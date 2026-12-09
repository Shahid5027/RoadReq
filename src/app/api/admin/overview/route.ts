import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { toPublicUser } from "@/lib/auth";
import { SERVICE_CATALOG } from "@/lib/services";
import { mutateDb } from "@/lib/store";

export const dynamic = "force-dynamic";

const UpdateConfigSchema = z.object({
  priorityWindowMs: z.number().int().min(2000).max(60000),
});

export async function GET() {
  const auth = await requireAuth(["admin"]);
  if (!auth.ok) return auth.response;

  const { db } = auth.ctx;
  const customers = db.users
    .filter((u) => u.role === "customer")
    .map((u) => ({
      ...toPublicUser(u),
      profile: db.customerProfiles.find((c) => c.userId === u.id) ?? null,
    }));

  const allDispatches = db.incidents.flatMap((inc) => inc.dispatches);
  const serviceAnalytics = SERVICE_CATALOG.map((svc) => ({
    serviceId: svc.id,
    division: svc.division,
    name: svc.name,
    count: allDispatches.filter((d) => d.serviceId === svc.id).length,
    completedCount: allDispatches.filter(
      (d) => d.serviceId === svc.id && d.status === "COMPLETED"
    ).length,
  })).filter((item) => item.count > 0);

  const rejectedOrExpiredOffers = allDispatches.reduce(
    (sum, d) =>
      sum +
      d.offers.filter((o) => o.status === "REJECTED" || o.status === "EXPIRED").length,
    0
  );

  const totalRevenueInr = db.incidents
    .filter((inc) => inc.payment.status === "PAID")
    .reduce((sum, inc) => sum + inc.payment.amountInr, 0);

  const metrics = {
    totalProviders: db.providerProfiles.length,
    approvedProviders: db.providerProfiles.filter(
      (p) => p.approvalStatus === "APPROVED" && !p.isSuspended
    ).length,
    pendingApprovals: db.providerProfiles.filter((p) => p.approvalStatus === "PENDING").length,
    onlineProviders: db.providerProfiles.filter(
      (p) => p.isOnline && p.approvalStatus === "APPROVED" && !p.isSuspended
    ).length,
    chargingStationsCount: db.chargingStations.length,
    availableStationsCount: db.chargingStations.filter((s) => s.status === "AVAILABLE").length,
    registeredCustomers: customers.length,
    totalIncidents: db.incidents.length,
    activeIncidents: db.incidents.filter(
      (i) => !["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(i.status)
    ).length,
    totalDispatches: allDispatches.length,
    roadresqDispatches: allDispatches.filter((d) => d.division === "ROADRESQ").length,
    chargehopDispatches: allDispatches.filter((d) => d.division === "CHARGEHOP").length,
    completedDispatches: allDispatches.filter((d) => d.status === "COMPLETED").length,
    cancelledIncidents: db.incidents.filter(
      (i) => i.status === "CUSTOMER_CANCELLED" || i.status === "PROVIDER_CANCELLED"
    ).length,
    rejectedOrExpiredOffers,
    noProviderCount: allDispatches.filter((d) => d.status === "NO_PROVIDER_AVAILABLE").length,
    openDisputesCount: db.incidents.filter(
      (i) => i.dispute && ["OPEN", "UNDER_REVIEW"].includes(i.dispute.status)
    ).length,
    totalRevenueInr,
  };

  return NextResponse.json({
    metrics,
    config: db.config,
    serviceAnalytics,
    providers: db.providerProfiles,
    chargingStations: db.chargingStations,
    customers,
    incidents: db.incidents,
    activityLogs: db.activityLogs.slice(0, 80),
    version: db.version,
    lastUpdatedAt: db.lastUpdatedAt,
  });
}

export async function PATCH(request: Request) {
  const auth = await requireAuth(["admin"]);
  if (!auth.ok) return auth.response;

  try {
    const body = await request.json();
    const parsed = UpdateConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Priority window must be between 2000ms and 60000ms" },
        { status: 400 }
      );
    }

    const updated = await mutateDb("CONFIG_UPDATED", (db) => {
      db.config.priorityWindowMs = parsed.data.priorityWindowMs;
      return { config: db.config };
    });

    return NextResponse.json(updated);
  } catch {
    return NextResponse.json({ error: "Failed to update config" }, { status: 400 });
  }
}
