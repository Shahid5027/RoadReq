"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Consultation } from "@/types/platform";

function getIceServers(): RTCIceServer[] {
  const servers: RTCIceServer[] = [
    { urls: "stun:stun.l.google.com:19302" },
    { urls: "stun:stun1.l.google.com:19302" },
  ];
  const turn = process.env.NEXT_PUBLIC_TURN_URL?.trim();
  if (turn) {
    const urls = turn.split(",").map((u) => u.trim()).filter(Boolean);
    if (urls.length > 0) {
      servers.push({
        urls,
        username: process.env.NEXT_PUBLIC_TURN_USERNAME?.trim() || undefined,
        credential: process.env.NEXT_PUBLIC_TURN_CREDENTIAL?.trim() || undefined,
      });
    }
  }
  return servers;
}

export function useWebRTCCall(params: {
  endpoint: string;
  role: "customer" | "provider";
  consultation: Consultation | null;
  onRefresh: () => Promise<void>;
}) {
  const { endpoint, role, consultation, onRefresh } = params;
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const seqRef = useRef(0);
  const offerSentRef = useRef(false);

  const [camOn, setCamOn] = useState(true);
  const [micOn, setMicOn] = useState(true);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [hasRemote, setHasRemote] = useState(false);

  const cleanupPeer = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    seqRef.current = 0;
    offerSentRef.current = false;
    setHasRemote(false);
  }, []);

  useEffect(() => cleanupPeer, [cleanupPeer]);

  const postAction = useCallback(
    async (payload: Record<string, unknown>) => {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      await onRefresh();
      return res;
    },
    [endpoint, onRefresh]
  );

  const initPeer = useCallback(async () => {
    if (pcRef.current) return pcRef.current;
    if (!navigator.mediaDevices?.getUserMedia) {
      setMediaError("Camera/mic requires HTTPS or localhost.");
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      streamRef.current = stream;
      if (localVideoRef.current) localVideoRef.current.srcObject = stream;

      const pc = new RTCPeerConnection({ iceServers: getIceServers() });
      stream.getTracks().forEach((t) => pc.addTrack(t, stream));
      pc.ontrack = (e) => {
        if (remoteVideoRef.current && e.streams[0]) {
          remoteVideoRef.current.srcObject = e.streams[0];
          setHasRemote(true);
        }
      };
      pc.onicecandidate = (e) => {
        if (e.candidate) {
          void postAction({ action: "signal", type: "ice-candidate", payload: e.candidate.toJSON() });
        }
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === "connected") void postAction({ action: "mark_connected" });
      };
      pcRef.current = pc;
      return pc;
    } catch {
      setMediaError("Camera or microphone permission denied.");
      return null;
    }
  }, [postAction]);

  useEffect(() => {
    if (!consultation) return;
    const state = consultation.callState;
    if (state === "ENDED" || state === "REJECTED" || state === "FAILED") {
      cleanupPeer();
      return;
    }

    const isInitiator = consultation.initiatorRole === role;
    if ((state === "CONNECTING" || state === "CONNECTED") && isInitiator && !offerSentRef.current) {
      offerSentRef.current = true;
      void (async () => {
        const pc = await initPeer();
        if (!pc) return;
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        await postAction({ action: "signal", type: "offer", payload: offer });
      })();
    }

    const incoming = consultation.signals.filter(
      (s) => s.senderRole !== role && s.seq > seqRef.current
    );
    if (incoming.length === 0) return;

    void (async () => {
      for (const sig of incoming) {
        seqRef.current = Math.max(seqRef.current, sig.seq);
        if (sig.type === "offer") {
          const pc = await initPeer();
          if (!pc) continue;
          await pc.setRemoteDescription(new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit));
          const ans = await pc.createAnswer();
          await pc.setLocalDescription(ans);
          await postAction({ action: "signal", type: "answer", payload: ans });
        } else if (sig.type === "answer" && pcRef.current) {
          await pcRef.current.setRemoteDescription(
            new RTCSessionDescription(sig.payload as RTCSessionDescriptionInit)
          );
        } else if (sig.type === "ice-candidate" && pcRef.current) {
          await pcRef.current.addIceCandidate(new RTCIceCandidate(sig.payload as RTCIceCandidateInit));
        }
      }
    })();
  }, [consultation, role, cleanupPeer, initPeer, postAction]);

  function toggleCam() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setCamOn(track.enabled);
    }
  }

  function toggleMic() {
    const track = streamRef.current?.getAudioTracks()[0];
    if (track) {
      track.enabled = !track.enabled;
      setMicOn(track.enabled);
    }
  }

  return {
    localVideoRef,
    remoteVideoRef,
    camOn,
    micOn,
    hasRemote,
    mediaError,
    postAction,
    initPeer,
    cleanupPeer,
    toggleCam,
    toggleMic,
  };
}
