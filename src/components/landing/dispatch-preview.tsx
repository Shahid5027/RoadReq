import React from "react";
import { Disc, Radio, Timer, Zap } from "lucide-react";

export function DispatchPreviewPanel() {
  return (
    <div
      id="dispatch"
      className="overflow-hidden rounded-md border border-slate-800 bg-slate-950 text-slate-100"
    >
      <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <Radio className="h-3.5 w-3.5 text-amber-400" />
          <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-300">
            Unified Dispatch Protocol
          </span>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
          <Timer className="h-3 w-3" /> 30s Exclusive Window
        </span>
      </div>

      <div className="space-y-3 p-4 text-xs">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <p className="font-mono text-[10px] text-slate-400">PARENT INCIDENT · CRITICAL</p>
            <p className="mt-0.5 font-semibold text-white">
              EV Flat Tyre + 4% SoC Battery Rescue
            </p>
          </div>
          <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300">
            2 DISPATCHES
          </span>
        </div>

        <div className="space-y-2">
          <div className="rounded border border-amber-500/30 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-amber-300">
                <Disc className="h-3.5 w-3.5" /> ROADRESQ · Flat Tyre
              </span>
              <span className="font-mono text-[10px] text-emerald-400">EN ROUTE · 11m</span>
            </div>
            <p className="mt-1 text-[11px] text-slate-400">
              Ranked by distance, operating hours &amp; reliability · Mutex-locked assignment
            </p>
          </div>

          <div className="rounded border border-cyan-500/30 bg-slate-900/90 p-3">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                <Zap className="h-3.5 w-3.5" /> CHARGEHOP · Mobile EV Charge
              </span>
              <span className="font-mono text-[10px] text-amber-300">OFFERED · 24s LEFT</span>
            </div>
            <div className="mt-2 h-1 w-full overflow-hidden rounded bg-slate-800">
              <div className="h-full w-4/5 bg-cyan-400" />
            </div>
            <p className="mt-1.5 text-[11px] text-slate-400">
              CCS2 connector verified · Rejections excluded from re-offer
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 border-t border-slate-800 pt-2.5 font-mono text-[10px] text-slate-400">
          <div>STATES: 12</div>
          <div className="text-center">LOCK: ATOMIC</div>
          <div className="text-right">SYNC: SSE + 3s</div>
        </div>
      </div>
    </div>
  );
}

