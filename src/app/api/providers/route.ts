import { NextResponse } from "next/server";
import { getSessionPayload } from "@/lib/auth";
import { calculateDistanceKm } from "@/lib/geo";
import { getDb } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const session = await getSessionPayload();
  const db = await getDb();
  const { searchParams } = new URL(request.url);
  const serviceFilter = searchParams.get("service")?.trim();
  const latParam = Number(searchParams.get("lat"));
  const lngParam = Number(searchParams.get("lng"));
  const hasCoords = !Number.isNaN(latParam) && !Number.isNaN(lngParam);

  const providers = db.providerProfiles
    .filter((p) =>
      session?.role === "admin"
        ? true
        : p.approvalStatus === "APPROVED" && !p.isSuspended
    )
    .filter((p) =>
      serviceFilter ? p.services.includes(serviceFilter as never) : true
    )
    .map((p) => ({
      id: p.id,
      fullName: p.fullName,
      businessName: p.businessName,
      providerTypes: p.providerTypes,
      services: p.services,
      yearsExperience: p.yearsExperience,
      location: p.location,
      serviceRadiusKm: p.serviceRadiusKm,
      operatingHours: p.operatingHours,
      capabilities: p.capabilities,
      isOnline: p.isOnline,
      isSuspended: p.isSuspended,
      maxActiveJobs: p.maxActiveJobs,
      approvalStatus: p.approvalStatus,
      identityVerificationStatus: p.identityVerificationStatus,
      ratingAverage: p.ratingAverage,
      ratingCount: p.ratingCount,
      completedJobsCount: p.completedJobsCount,
      distanceKm: hasCoords
        ? calculateDistanceKm(latParam, lngParam, p.location.lat, p.location.lng)
        : undefined,
    }));

  return NextResponse.json({ providers });
}
