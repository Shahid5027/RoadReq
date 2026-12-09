import { NextResponse } from "next/server";
import { z } from "zod";
import { requireAuth } from "@/lib/api-helpers";
import { mutateDb, withDispatchLock } from "@/lib/store";

const ConsultationActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("initiate") }),
  z.object({ action: z.literal("accept_call") }),
  z.object({ action: z.literal("reject_call"), reason: z.string().max(160).optional() }),
  z.object({ action: z.literal("mark_missed") }),
  z.object({ action: z.literal("mark_connected") }),
  z.object({ action: z.literal("mark_failed"), reason: z.string().max(200) }),
  z.object({
    action: z.literal("signal"),
    type: z.enum(["offer", "answer", "ice-candidate", "hangup"]),
    payload: z.unknown(),
  }),
  z.object({ action: z.literal("message"), text: z.string().min(1).max(600) }),
  z.object({
    action: z.literal("end_call"),
    durationSeconds: z.number().min(0).max(7200).default(0),
  }),
]);

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["customer", "provider"]);
  if (!auth.ok) return auth.response;

  const { id, dispatchId } = await context.params;
  const { db, user, providerProfile } = auth.ctx;
  const incident = db.incidents.find((inc) => inc.id === id);
  const dispatch = incident?.dispatches.find((d) => d.id === dispatchId);
  if (!incident || !dispatch) {
    return NextResponse.json({ error: "Dispatch not found" }, { status: 404 });
  }

  const isCustomer = user.role === "customer" && incident.customerId === user.id;
  const isProvider =
    user.role === "provider" && providerProfile?.id === dispatch.assignedProviderId;
  if (!isCustomer && !isProvider) {
    return NextResponse.json({ error: "Access denied" }, { status: 403 });
  }

  return NextResponse.json({ consultation: dispatch.consultation });
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string; dispatchId: string }> }
) {
  const auth = await requireAuth(["customer", "provider"]);
  if (!auth.ok) return auth.response;

  const { id, dispatchId } = await context.params;

  try {
    const body = await request.json();
    const parsed = ConsultationActionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid consultation action" }, { status: 400 });
    }

    const data = parsed.data;
    const callerRole = auth.ctx.user.role as "customer" | "provider";

    const outcome = await withDispatchLock(`incident:${id}`, async () =>
      mutateDb(
        data.action === "signal" ? "WEBRTC_SIGNAL" : "CONSULTATION_UPDATED",
        (db) => {
          const incident = db.incidents.find((inc) => inc.id === id);
          const dispatch = incident?.dispatches.find((d) => d.id === dispatchId);
          if (!incident || !dispatch) {
            return { error: "Dispatch not found", status: 404 as const };
          }

          const isCustomer =
            callerRole === "customer" && incident.customerId === auth.ctx.user.id;
          const isProvider =
            callerRole === "provider" &&
            auth.ctx.providerProfile?.id === dispatch.assignedProviderId;

          if (!isCustomer && !isProvider) {
            return { error: "Access denied", status: 403 as const };
          }
          if (!dispatch.assignedProviderId) {
            return { error: "Provider not assigned yet", status: 409 as const };
          }

          const nowMs = Date.now();
          const now = new Date(nowMs).toISOString();

          if (data.action === "initiate") {
            const existingMsgs = dispatch.consultation?.messages ?? [];
            dispatch.consultation = {
              id: `cons-${dispatch.id}`,
              dispatchId: dispatch.id,
              callState: "RINGING",
              initiatorRole: callerRole,
              requestedAt: now,
              durationSeconds: 0,
              signals: [],
              messages: [
                ...existingMsgs,
                {
                  id: `msg-${nowMs}-sys`,
                  senderRole: "system",
                  senderName: "ROADRESQ Call",
                  text: `${auth.ctx.user.name} started a live video call.`,
                  createdAt: now,
                },
              ],
            };
          } else if (data.action === "accept_call" && dispatch.consultation) {
            dispatch.consultation.callState = "CONNECTING";
            dispatch.consultation.acceptedAt = now;
          } else if (data.action === "reject_call" && dispatch.consultation) {
            dispatch.consultation.callState = "REJECTED";
            dispatch.consultation.endedAt = now;
            dispatch.consultation.failureReason = data.reason || "Call declined";
          } else if (
            data.action === "mark_missed" &&
            dispatch.consultation?.callState === "RINGING"
          ) {
            dispatch.consultation.callState = "MISSED";
            dispatch.consultation.endedAt = now;
          } else if (data.action === "mark_connected" && dispatch.consultation) {
            dispatch.consultation.callState = "CONNECTED";
            dispatch.consultation.connectedAt =
              dispatch.consultation.connectedAt || now;
          } else if (data.action === "mark_failed" && dispatch.consultation) {
            dispatch.consultation.callState = "FAILED";
            dispatch.consultation.failureReason = data.reason;
            dispatch.consultation.endedAt = now;
          } else if (data.action === "signal") {
            if (!dispatch.consultation) {
              return { error: "Call not initialized", status: 404 as const };
            }
            const nextSeq = (dispatch.consultation.signals.at(-1)?.seq ?? 0) + 1;
            dispatch.consultation.signals.push({
              id: `sig-${nowMs}-${nextSeq}`,
              seq: nextSeq,
              senderRole: callerRole,
              senderUserId: auth.ctx.user.id,
              type: data.type,
              payload: data.payload,
              createdAt: now,
            });
            if (dispatch.consultation.signals.length > 120) {
              dispatch.consultation.signals = dispatch.consultation.signals.slice(-120);
            }
          } else if (data.action === "message") {
            if (!dispatch.consultation) {
              dispatch.consultation = {
                id: `cons-${dispatch.id}`,
                dispatchId: dispatch.id,
                callState: "ENDED",
                initiatorRole: callerRole,
                requestedAt: now,
                durationSeconds: 0,
                signals: [],
                messages: [],
              };
            }
            dispatch.consultation.messages.push({
              id: `msg-${nowMs}-${Math.random().toString(36).slice(2, 5)}`,
              senderRole: callerRole,
              senderName:
                callerRole === "provider"
                  ? auth.ctx.providerProfile?.businessName || auth.ctx.user.name
                  : auth.ctx.user.name,
              text: data.text.trim(),
              createdAt: now,
            });
          } else if (data.action === "end_call" && dispatch.consultation) {
            dispatch.consultation.callState = "ENDED";
            dispatch.consultation.endedAt = now;
            dispatch.consultation.durationSeconds = Math.max(
              dispatch.consultation.durationSeconds,
              data.durationSeconds
            );
          }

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
    return NextResponse.json({ error: "Consultation update failed" }, { status: 400 });
  }
}
