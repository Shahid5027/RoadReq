import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { rejectOfferByProvider } from "@/lib/dispatch/actions";
import { acceptOfferAtomically } from "@/lib/dispatch/accept";
import { sanitizeIncidentForRole } from "@/lib/privacy";
import { mutateDb, withDispatchLock } from "@/lib/store";

const RespondSchema = z.object({
  action: z.enum(["accept", "reject"]),
  reason: z.string().max(240).optional(),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["provider"]);
  if (!auth.ok) return auth.response;

  const providerProfile = auth.ctx.providerProfile;
  if (!providerProfile) {
    return NextResponse.json({ error: "Provider profile missing" }, { status: 403 });
  }

  const { id, dispatchId } = await context.params;

  try {
    const body = await request.json();
    const parsed = RespondSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid dispatch response" }, { status: 400 });
    }

    const result = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        "DISPATCH_RESPONDED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          if (!incident) {
            return { error: "Incident not found", status: 404 as const };
          }
          const dispatch = incident.dispatches.find((d) => d.id === dispatchId);
          if (!dispatch) {
            return { error: "Dispatch not found", status: 404 as const };
          }
          const liveProvider = db.providerProfiles.find(
            (p) => p.id === providerProfile.id
          );
          if (!liveProvider) {
            return { error: "Provider account not found", status: 404 as const };
          }

          const nowMs = Date.now();
          const outcome =
            parsed.data.action === "accept"
              ? acceptOfferAtomically({
                  dispatch,
                  incident,
                  provider: liveProvider,
                  db,
                  nowMs,
                })
              : rejectOfferByProvider({
                  dispatch,
                  incident,
                  provider: liveProvider,
                  reason: parsed.data.reason,
                  db,
                  nowMs,
                });

          if (!outcome.ok) {
            return { error: outcome.error, status: outcome.status };
          }

          const sanitized = sanitizeIncidentForRole(
            incident,
            "provider",
            auth.ctx.user.id,
            liveProvider
          );
          return { incident: sanitized, dispatch };
        },
        id
      )
    );

    if ("error" in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Dispatch response failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
