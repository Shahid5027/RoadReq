"use client";

import React, { useState } from "react";
import { CreditCard, ShieldAlert, Star } from "lucide-react";
import { Incident, PaymentMethod } from "@/types/incidents";

export function IncidentSettlement({
  incident,
  onRefresh,
}: {
  incident: Incident;
  onRefresh: () => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [payMethod, setPayMethod] = useState<PaymentMethod>("UPI");
  const [rating, setRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [disputeReason, setDisputeReason] = useState("");
  const [disputeDesc, setDisputeDesc] = useState("");
  const [showDispute, setShowDispute] = useState(false);

  async function handlePay() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/incidents/${incident.id}/payment`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ method: payMethod }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || "Payment failed");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleReview(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/incidents/${incident.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment: reviewComment }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || "Review failed");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function handleDispute(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(`/api/incidents/${incident.id}/dispute`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: disputeReason, description: disputeDesc }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Dispute failed");
        return;
      }
      setShowDispute(false);
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-3">
      {err && (
        <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {err}
        </div>
      )}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="space-y-3 rounded border border-slate-200 bg-white p-4 text-xs">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-bold text-slate-900">
              <CreditCard className="h-4 w-4 text-slate-700" /> Payment Record
            </span>
            <span className="font-mono font-bold text-slate-950">
              ₹{incident.payment.amountInr} · {incident.payment.status}
            </span>
          </div>

          {incident.payment.status === "PENDING" && (
            <div className="flex gap-2">
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value as PaymentMethod)}
                className="rounded border border-slate-300 px-2 py-1"
              >
                <option value="UPI">UPI</option>
                <option value="CARD">Card</option>
                <option value="WALLET">Wallet</option>
                <option value="CASH">Cash</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handlePay()}
                className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
              >
                Pay ₹{incident.payment.amountInr}
              </button>
            </div>
          )}

          {!incident.dispute ? (
            <button
              type="button"
              onClick={() => setShowDispute(!showDispute)}
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-600 hover:text-rose-700"
            >
              <ShieldAlert className="h-3.5 w-3.5" /> Report Issue / Open Dispute
            </button>
          ) : (
            <div className="rounded border border-amber-200 bg-amber-50 p-2">
              Dispute ({incident.dispute.status}): {incident.dispute.reason}
            </div>
          )}

          {showDispute && (
            <form onSubmit={handleDispute} className="space-y-2 border-t border-slate-100 pt-2">
              <input
                type="text"
                required
                value={disputeReason}
                onChange={(e) => setDisputeReason(e.target.value)}
                placeholder="Dispute subject"
                className="w-full rounded border border-slate-300 px-2 py-1"
              />
              <textarea
                rows={2}
                required
                value={disputeDesc}
                onChange={(e) => setDisputeDesc(e.target.value)}
                placeholder="Describe the billing or service issue..."
                className="w-full rounded border border-slate-300 px-2 py-1"
              />
              <button
                type="submit"
                disabled={busy}
                className="rounded bg-rose-700 px-3 py-1 font-semibold text-white"
              >
                Submit Dispute
              </button>
            </form>
          )}
        </div>

        {incident.status === "COMPLETED" && !incident.review && (
          <form
            onSubmit={handleReview}
            className="space-y-2 rounded border border-slate-200 bg-white p-4 text-xs"
          >
            <p className="inline-flex items-center gap-1 font-bold text-slate-900">
              <Star className="h-4 w-4 text-amber-500" /> Rate Service Experience
            </p>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setRating(s)}
                  className={`rounded border px-2 py-1 font-mono ${
                    rating === s ? "border-amber-600 bg-amber-50 font-bold" : "border-slate-200"
                  }`}
                >
                  {s}★
                </button>
              ))}
            </div>
            <input
              type="text"
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share feedback on response time & quality"
              className="w-full rounded border border-slate-300 px-2.5 py-1.5"
            />
            <button
              type="submit"
              disabled={busy}
              className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white"
            >
              Submit Review
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
