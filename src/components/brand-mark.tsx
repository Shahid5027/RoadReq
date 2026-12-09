import React from "react";

interface BrandMarkProps {
  size?: "sm" | "md" | "lg";
  subtitle?: string;
}

export function BrandMark({ size = "md", subtitle }: BrandMarkProps) {
  const iconBox = {
    sm: "h-7 w-7",
    md: "h-8 w-8",
    lg: "h-10 w-10",
  }[size];

  const textClass = {
    sm: "text-sm sm:text-base",
    md: "text-base sm:text-lg",
    lg: "text-lg sm:text-xl",
  }[size];

  return (
    <div className="inline-flex min-w-0 items-center gap-2">
      <div
        className={
          `${iconBox} flex shrink-0 items-center justify-center rounded ` +
          "bg-slate-950 text-white ring-1 ring-slate-900/10"
        }
        aria-hidden="true"
      >
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.2"
        >
          <path d="M12 2L4 7v5c0 5 3.4 9.6 8 11 4.6-1.4 8-6 8-11V7l-8-5z" />
          <path d="M13 7l-3 5h4l-3 5" stroke="#22D3EE" />
        </svg>
      </div>
      <div className="min-w-0 leading-none">
        <div className="flex items-center gap-1 whitespace-nowrap">
          <span className={`${textClass} font-bold tracking-tight text-slate-950`}>
            ROADRESQ
          </span>
          <span className="text-[11px] font-semibold text-slate-400">×</span>
          <span className={`${textClass} font-bold tracking-tight text-cyan-700`}>
            CHARGEHOP
          </span>
        </div>
        {subtitle && (
          <p className="mt-0.5 truncate text-[10px] font-semibold uppercase tracking-wider text-slate-500">
            {subtitle}
          </p>
        )}
      </div>
    </div>
  );
}
