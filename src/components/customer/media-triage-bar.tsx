"use client";

import React from "react";
import { Cpu, ImagePlus, Loader2, Trash2 } from "lucide-react";
import { AIDiagnosis, UploadedMedia } from "@/types/platform";

export function MediaTriageBar({
  media,
  uploading,
  triaging,
  diagnosis,
  onUpload,
  onRemoveMedia,
  onRunTriage,
}: {
  media: UploadedMedia[];
  uploading: boolean;
  triaging: boolean;
  diagnosis: AIDiagnosis | null;
  onUpload: (e: React.ChangeEvent<HTMLInputElement>) => void;
  onRemoveMedia: (id: string) => void;
  onRunTriage: () => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label
          className={
            "inline-flex cursor-pointer items-center gap-1.5 rounded border " +
            "border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700"
          }
        >
          <ImagePlus className="h-3.5 w-3.5" />
          {uploading ? "Uploading..." : "Attach Photo/Video (10MB)"}
          <input
            type="file"
            accept="image/*,video/mp4,video/quicktime"
            className="hidden"
            onChange={onUpload}
          />
        </label>
        <button
          type="button"
          disabled={triaging}
          onClick={onRunTriage}
          className={
            "inline-flex items-center gap-1.5 rounded border border-slate-300 " +
            "bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800"
          }
        >
          {triaging ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Cpu className="h-3.5 w-3.5 text-amber-600" />
          )}
          Run AI Triage
        </button>
      </div>

      {media.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {media.map((m) => (
            <div
              key={m.id}
              className="flex items-center gap-1.5 rounded border border-slate-200 bg-slate-50 px-2 py-1 text-[11px]"
            >
              <span className="max-w-[140px] truncate">{m.name}</span>
              <button
                type="button"
                onClick={() => onRemoveMedia(m.id)}
                className="text-rose-600"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}

      {diagnosis && (
        <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
          <p className="font-bold text-slate-900">Triage: {diagnosis.identifiedProblem}</p>
          <p className="mt-0.5 text-slate-600">
            Estimate ₹{diagnosis.estimatedCostMinInr}–₹{diagnosis.estimatedCostMaxInr} ·{" "}
            {diagnosis.estimatedDurationMinutes} mins ({diagnosis.engineMode})
          </p>
        </div>
      )}
    </div>
  );
}
