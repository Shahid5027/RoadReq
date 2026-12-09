"use client";

import React, { useState } from "react";
import { CheckCircle2, Lock, XCircle } from "lucide-react";
import { ServiceDispatch } from "@/types/incidents";

export function DispatchQuotePanel({
  incidentId,
  dispatch,
  role,
  onRefresh,
}: {
  incidentId: string;
  dispatch: ServiceDispatch;
  role: "customer" | "provider";
  onRefresh: () => Promise<void>;
}) {
  const quote = dispatch.quote;
  const [labour, setLabour] = useState(String(quote?.labourChargesInr ?? 350));
  const [material, setMaterial] = useState(String(quote?.materialChargesInr ?? 200));
  const [additional, setAdditional] = useState(String(quote?.additionalChargesInr ?? 0));
  const [notes, setNotes] = useState(
    quote?.breakdownNotes ?? "Roadside labour & replacement parts"
  );
  const [counterAmt, setCounterAmt] = useState(
    String(quote ? Math.max(100, quote.amountInr - 100) : 450)
  );
  const [counterNote, setCounterNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const endpoint = `/api/incidents/${incidentId}/dispatches/${dispatch.id}/quote`;

  async function submitInitial(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          labourChargesInr: Number(labour) || 0,
          materialChargesInr: Number(material) || 0,
          additionalChargesInr: Number(additional) || 0,
          breakdownNotes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || "Failed to submit quote");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  async function sendAction(payload: Record<string, unknown>) {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(endpoint, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) setErr(data.error || "Action failed");
      setCounterNote("");
      await onRefresh();
    } finally {
      setBusy(false);
    }
  }

  if (!quote) {
    if (role === "customer") {
      return (
        <div className="rounded-md border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
          Base dispatch estimate:{" "}
          <span className="font-mono font-bold text-slate-900">
            ₹{dispatch.fare.totalInr}
          </span>
          . Provider may submit an itemized repair/parts quote after arrival.
        </div>
      );
    }
    if (["COMPLETED", "CUSTOMER_CANCELLED"].includes(dispatch.status)) return null;

    return (
      <form
        onSubmit={submitInitial}
        className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3 text-xs"
      >
        <p className="font-bold text-slate-900">Submit Itemized Quote (Optional)</p>
        {err && <p className="text-rose-700">{err}</p>}
        <div className="grid grid-cols-3 gap-2">
          <input
            type="number"
            min={0}
            value={labour}
            onChange={(e) => setLabour(e.target.value)}
            placeholder="Labour"
            className="rounded border border-slate-300 px-2 py-1"
          />
          <input
            type="number"
            min={0}
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Parts/kWh"
            className="rounded border border-slate-300 px-2 py-1"
          />
          <input
            type="number"
            min={0}
            value={additional}
            onChange={(e) => setAdditional(e.target.value)}
            placeholder="Extra"
            className="rounded border border-slate-300 px-2 py-1"
          />
        </div>
        <input
          type="text"
          required
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Breakdown notes..."
          className="w-full rounded border border-slate-300 px-2 py-1"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded bg-slate-950 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
        >
          Send Quote (₹{(Number(labour) || 0) + (Number(material) || 0) + (Number(additional) || 0)})
        </button>
      </form>
    );
  }

  const isMyTurn = quote.awaitingResponseFrom === role;

  return (
    <div className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-slate-900">Itemized Quotation</span>
        <span className="font-mono font-bold text-slate-950">₹{quote.amountInr}</span>
      </div>
      <p className="text-slate-600">{quote.breakdownNotes}</p>
      {err && <p className="text-rose-700">{err}</p>}

      {quote.status === "APPROVED" ? (
        <div className="inline-flex items-center gap-1.5 text-emerald-700 font-semibold">
          <Lock className="h-3.5 w-3.5" /> Quote approved &amp; locked
        </div>
      ) : (
        isMyTurn && (
          <div className="space-y-2 border-t border-slate-100 pt-2">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendAction({ action: "accept" })}
                className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> Accept ₹{quote.amountInr}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void sendAction({ action: "reject" })}
                className="inline-flex items-center gap-1 rounded border border-rose-300 px-2.5 py-1 font-semibold text-rose-700"
              >
                <XCircle className="h-3.5 w-3.5" /> Decline
              </button>
            </div>

            {role === "customer" && (
              <div className="flex gap-2">
                <input
                  type="number"
                  min={100}
                  value={counterAmt}
                  onChange={(e) => setCounterAmt(e.target.value)}
                  className="w-24 rounded border border-slate-300 px-2 py-1"
                />
                <input
                  type="text"
                  value={counterNote}
                  onChange={(e) => setCounterNote(e.target.value)}
                  placeholder="Counter note"
                  className="flex-1 rounded border border-slate-300 px-2 py-1"
                />
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void sendAction({
                      action: "counter",
                      totalAmountInr: Number(counterAmt),
                      note: counterNote,
                    })
                  }
                  className="rounded bg-amber-600 px-2.5 py-1 font-semibold text-white"
                >
                  Counter
                </button>
              </div>
            )}

            {role === "provider" && (
              <div className="space-y-1.5 border-t border-slate-100 pt-2">
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="number"
                    min={0}
                    value={labour}
                    onChange={(e) => setLabour(e.target.value)}
                    placeholder="Labour"
                    className="rounded border border-slate-300 px-2 py-1"
                  />
                  <input
                    type="number"
                    min={0}
                    value={material}
                    onChange={(e) => setMaterial(e.target.value)}
                    placeholder="Parts"
                    className="rounded border border-slate-300 px-2 py-1"
                  />
                  <input
                    type="number"
                    min={0}
                    value={additional}
                    onChange={(e) => setAdditional(e.target.value)}
                    placeholder="Extra"
                    className="rounded border border-slate-300 px-2 py-1"
                  />
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Revision note"
                    className="flex-1 rounded border border-slate-300 px-2 py-1"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void sendAction({
                        action: "revise",
                        labourChargesInr: Number(labour) || 0,
                        materialChargesInr: Number(material) || 0,
                        additionalChargesInr: Number(additional) || 0,
                        note: notes.trim() || "Revised quote",
                      })
                    }
                    className="rounded bg-slate-950 px-2.5 py-1 font-semibold text-white"
                  >
                    Revise
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}
