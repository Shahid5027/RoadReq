"use client";

import React, { useState } from "react";
import { Bell, Check } from "lucide-react";
import { NotificationItem } from "@/types/platform";

export function NotificationsBell({
  notifications,
  onMarkRead,
}: {
  notifications: NotificationItem[];
  onMarkRead: () => Promise<void>;
}) {
  const [open, setOpen] = useState(false);
  const unreadCount = notifications.filter((n) => !n.read).length;

  async function handleToggle() {
    const next = !open;
    setOpen(next);
    if (next && unreadCount > 0) {
      await fetch("/api/notifications", { method: "PATCH" });
      await onMarkRead();
    }
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => void handleToggle()}
        className={
          "relative inline-flex items-center justify-center rounded-md border " +
          "border-slate-200 bg-white p-2 text-slate-700 hover:bg-slate-50"
        }
        aria-label="Notifications"
      >
        <Bell className="h-4 w-4" />
        {unreadCount > 0 && (
          <span
            className={
              "absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center " +
              "rounded-full bg-amber-600 px-1 font-mono text-[10px] font-bold text-white"
            }
          >
            {unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-40 mt-2 w-80 overflow-hidden rounded-md border border-slate-200 bg-white shadow-lg">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-3 py-2">
            <span className="text-xs font-semibold text-slate-900">
              Alerts ({notifications.length})
            </span>
            {unreadCount === 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700">
                <Check className="h-3 w-3" /> All read
              </span>
            )}
          </div>
          <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
            {notifications.length === 0 ? (
              <p className="p-4 text-center text-xs text-slate-500">
                No alerts yet.
              </p>
            ) : (
              notifications.map((n) => (
                <div key={n.id} className="p-3 text-xs">
                  <p className="font-semibold text-slate-900">{n.title}</p>
                  <p className="mt-0.5 text-slate-600">{n.message}</p>
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString("en-IN")}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
