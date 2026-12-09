"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut, Power, Radio, Settings, ShieldCheck, Wallet } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { NotificationsBell } from "@/components/notifications-bell";
import { ActiveDispatchCard } from "@/components/provider/active-dispatch-card";
import { CapabilitySettings } from "@/components/provider/capability-settings";
import { ProviderEarningsTab } from "@/components/provider/earnings-tab";
import { IncomingOffers } from "@/components/provider/incoming-offers";
import { partitionProviderDispatches } from "@/lib/provider-helpers";
import { usePlatformSync } from "@/lib/use-platform-sync";
import { Incident } from "@/types/incidents";
import { NotificationItem, PublicUser } from "@/types/platform";
import { ChargingStation, ProviderProfile } from "@/types/providers";

type ProviderTab = "dispatch" | "earnings" | "settings";

export default function ProviderPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [provider, setProvider] = useState<ProviderProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [stations, setStations] = useState<ChargingStation[]>([]);
  const [tab, setTab] = useState<ProviderTab>("dispatch");
  const [statusError, setStatusError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sData = await sRes.json();
      if (!sData.user || sData.user.role !== "provider") {
        setUser(sData.user ?? null);
        return;
      }
      setUser(sData.user);
      setProvider(sData.providerProfile);
      setNotifications(sData.notifications ?? []);

      const [iRes, stRes] = await Promise.all([
        fetch("/api/incidents", { cache: "no-store" }),
        fetch("/api/stations", { cache: "no-store" }),
      ]);
      if (iRes.ok) {
        const iData = await iRes.json();
        setIncidents(iData.incidents ?? []);
      }
      if (stRes.ok && sData.providerProfile) {
        const stData = await stRes.json();
        setStations(
          (stData.stations ?? []).filter(
            (st: ChargingStation) => st.operatorProviderId === sData.providerProfile.id
          )
        );
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = usePlatformSync(loadData);

  const { incomingOffers, activeJobs, completedJobs, totalEarnings } = useMemo(
    () => partitionProviderDispatches(incidents, provider?.id),
    [incidents, provider?.id]
  );

  async function toggleOnline() {
    if (!provider) return;
    setStatusError(null);
    const res = await fetch(`/api/providers/${provider.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isOnline: !provider.isOnline }),
    });
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setStatusError(d.error || "Could not update availability");
    }
    await loadData();
  }

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4 p-4 sm:p-6">
        <div className="h-12 animate-pulse rounded bg-slate-200" />
        <div className="h-64 animate-pulse rounded bg-slate-200" />
      </div>
    );
  }

  if (!user || !provider) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded border border-slate-200 bg-white p-6 text-center text-xs">
          <p className="font-bold">Provider session required</p>
          <Link href="/login" className="mt-3 inline-block rounded bg-slate-950 px-4 py-2 text-white">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] pb-24 sm:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <Link href="/" className="min-w-0">
            <BrandMark size="sm" subtitle={provider.businessName} />
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            {[
              { id: "dispatch", label: `Dispatch (${incomingOffers.length + activeJobs.length})` },
              { id: "earnings", label: `Earnings (₹${totalEarnings})` },
              { id: "settings", label: "Capabilities" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as ProviderTab)}
                className={`rounded px-3 py-1.5 text-xs font-semibold ${
                  tab === item.id ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <span
              className={
                "hidden items-center gap-1 rounded border border-slate-200 bg-slate-50 " +
                "px-2 py-1 font-mono text-[10px] sm:inline-flex"
              }
            >
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-500" : "bg-amber-500"}`} />
              {connected ? "LIVE" : "SYNC"}
            </span>
            <button
              type="button"
              onClick={() => void toggleOnline()}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-bold ${
                provider.isOnline
                  ? "border-emerald-300 bg-emerald-50 text-emerald-800"
                  : "border-slate-300 bg-slate-100 text-slate-700"
              }`}
            >
              <Power className="h-3.5 w-3.5" />
              {provider.isOnline ? "ONLINE" : "OFFLINE"}
            </button>
            <NotificationsBell notifications={notifications} onMarkRead={loadData} />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded border border-slate-200 p-2 text-slate-600"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
        {statusError && (
          <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
            {statusError}
          </div>
        )}
        {provider.approvalStatus !== "APPROVED" && (
          <div className="flex items-center gap-2 rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>
              Account status: <strong>{provider.approvalStatus}</strong>. Admin approval is required
              before receiving live dispatches.
            </span>
          </div>
        )}

        {tab === "dispatch" && (
          <div className="space-y-6">
            <IncomingOffers offers={incomingOffers} nowMs={nowMs} onRefresh={loadData} />
            <div className="space-y-4">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-900">
                Active Assigned Jobs ({activeJobs.length}/{provider.maxActiveJobs})
              </h2>
              {activeJobs.length === 0 ? (
                <div className="rounded border border-slate-200 bg-white p-5 text-xs text-slate-500">
                  No active jobs assigned.
                </div>
              ) : (
                activeJobs.map(({ incident, dispatch }) => (
                  <ActiveDispatchCard
                    key={dispatch.id}
                    incident={incident}
                    dispatch={dispatch}
                    onRefresh={loadData}
                  />
                ))
              )}
            </div>
          </div>
        )}

        {tab === "earnings" && (
          <ProviderEarningsTab
            provider={provider}
            completedJobs={completedJobs}
            totalEarnings={totalEarnings}
          />
        )}

        {tab === "settings" && (
          <CapabilitySettings provider={provider} stations={stations} onSaved={loadData} />
        )}
      </main>

      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-30 grid grid-cols-3 border-t border-slate-200 bg-white sm:hidden">
        {[
          { id: "dispatch", label: "Dispatch", icon: Radio },
          { id: "earnings", label: "Earnings", icon: Wallet },
          { id: "settings", label: "Coverage", icon: Settings },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as ProviderTab)}
            className={`flex min-h-[54px] flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${
              tab === item.id ? "text-amber-600" : "text-slate-500"
            }`}
          >
            <item.icon className="h-4 w-4" />
            {item.label}
          </button>
        ))}
      </nav>
    </div>
  );
}
