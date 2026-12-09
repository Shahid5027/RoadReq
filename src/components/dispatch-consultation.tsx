"use client";

import React, { useState } from "react";
import {
  Camera,
  CameraOff,
  Mic,
  MicOff,
  PhoneCall,
  PhoneIncoming,
  PhoneOff,
  Send,
} from "lucide-react";
import { useWebRTCCall } from "@/lib/use-webrtc-call";
import { ServiceDispatch } from "@/types/incidents";

export function DispatchConsultation({
  incidentId,
  dispatch,
  role,
  counterpartyName,
  onRefresh,
}: {
  incidentId: string;
  dispatch: ServiceDispatch;
  role: "customer" | "provider";
  counterpartyName: string;
  onRefresh: () => Promise<void>;
}) {
  const [chatText, setChatText] = useState("");
  const endpoint = `/api/incidents/${incidentId}/dispatches/${dispatch.id}/consultation`;
  const call = useWebRTCCall({
    endpoint,
    role,
    consultation: dispatch.consultation,
    onRefresh,
  });

  const cons = dispatch.consultation;
  const state = cons?.callState ?? null;
  const isIncoming = state === "RINGING" && cons?.initiatorRole !== role;

  async function handleSendChat(e: React.FormEvent) {
    e.preventDefault();
    if (!chatText.trim()) return;
    const text = chatText.trim();
    setChatText("");
    await call.postAction({ action: "message", text });
  }

  return (
    <div className="space-y-3 rounded-md border border-slate-200 bg-white p-3 text-xs">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-slate-900">
            Live Comms · {counterpartyName}
          </p>
          <p className="text-[11px] text-slate-500">
            {state ? `Call state: ${state}` : "Direct WebRTC video & dispatch chat"}
          </p>
        </div>

        <div className="flex items-center gap-2">
          {!state || ["ENDED", "REJECTED", "MISSED", "FAILED"].includes(state) ? (
            <button
              type="button"
              onClick={async () => {
                await call.initPeer();
                await call.postAction({ action: "initiate" });
              }}
              className="inline-flex items-center gap-1 rounded bg-slate-950 px-2.5 py-1.5 font-semibold text-white hover:bg-slate-800"
            >
              <PhoneCall className="h-3.5 w-3.5 text-cyan-400" /> Video Call
            </button>
          ) : isIncoming ? (
            <>
              <button
                type="button"
                onClick={async () => {
                  await call.initPeer();
                  await call.postAction({ action: "accept_call" });
                }}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1.5 font-semibold text-white"
              >
                <PhoneIncoming className="h-3.5 w-3.5" /> Answer
              </button>
              <button
                type="button"
                onClick={() => void call.postAction({ action: "reject_call" })}
                className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1.5 font-semibold text-white"
              >
                <PhoneOff className="h-3.5 w-3.5" /> Decline
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={async () => {
                call.cleanupPeer();
                await call.postAction({ action: "end_call", durationSeconds: 0 });
              }}
              className="inline-flex items-center gap-1 rounded bg-rose-600 px-2.5 py-1.5 font-semibold text-white"
            >
              <PhoneOff className="h-3.5 w-3.5" /> End Call
            </button>
          )}
        </div>
      </div>

      {call.mediaError && (
        <p className="rounded border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-amber-800">
          {call.mediaError}
        </p>
      )}

      {(state === "CONNECTING" || state === "CONNECTED" || state === "RINGING") && (
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <video
              ref={call.localVideoRef}
              autoPlay
              muted
              playsInline
              className="h-28 w-full rounded bg-slate-950 object-cover"
            />
            <video
              ref={call.remoteVideoRef}
              autoPlay
              playsInline
              className="h-28 w-full rounded bg-slate-900 object-cover"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={call.toggleCam}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1"
            >
              {call.camOn ? <Camera className="h-3.5 w-3.5" /> : <CameraOff className="h-3.5 w-3.5" />}
              Cam
            </button>
            <button
              type="button"
              onClick={call.toggleMic}
              className="inline-flex items-center gap-1 rounded border border-slate-300 px-2 py-1"
            >
              {call.micOn ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              Mic
            </button>
          </div>
        </div>
      )}

      <div className="max-h-32 space-y-1 overflow-y-auto rounded border border-slate-100 bg-slate-50 p-2">
        {(cons?.messages ?? []).length === 0 ? (
          <p className="text-slate-400">No messages yet.</p>
        ) : (
          cons?.messages.map((m) => (
            <div key={m.id}>
              <span className="font-semibold text-slate-900">{m.senderName}: </span>
              <span className="text-slate-700">{m.text}</span>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSendChat} className="flex gap-2">
        <input
          type="text"
          value={chatText}
          onChange={(e) => setChatText(e.target.value)}
          placeholder="Message responder..."
          className="flex-1 rounded border border-slate-300 px-2.5 py-1.5"
        />
        <button
          type="submit"
          className="inline-flex items-center gap-1 rounded bg-slate-900 px-3 py-1.5 font-semibold text-white"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}
