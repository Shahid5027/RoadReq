"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Compass, History, LogOut, PlusCircle, Zap } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { CustomerHistoryTab } from "@/components/customer/history-tab";
import { IncidentTracker } from "@/components/customer/incident-tracker";
import { IncidentWizard } from "@/components/customer/incident-wizard";
import { StationDiscovery } from "@/components/customer/station-discovery";
import { NotificationsBell } from "@/components/notifications-bell";
import { DEFAULT_HUB_COORDS } from "@/lib/geo";
import { usePlatformSync } from "@/lib/use-platform-sync";
import { Incident } from "@/types/incidents";
import { CustomerProfile, NotificationItem, PublicUser } from "@/types/platform";
import { ServiceCategoryId } from "@/types/services";

type CustomerTab = "track" | "new" | "stations" | "history";

function CustomerPortalContent() {
  const router = useRouter();
  const params = useSearchParams();
  const initialSvc = params.get("service") as ServiceCategoryId | null;
  const initialTab = (params.get("tab") as CustomerTab | null) || (initialSvc ? "new" : "track");

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [tab, setTab] = useState<CustomerTab>(initialTab);
  const [wizardService, setWizardService] = useState<ServiceCategoryId | undefined>(
    initialSvc ?? undefined
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const t = setInterval(() => setNowMs(Date.now()), 500);
    return () => clearInterval(t);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sData = await sRes.json();
      if (!sData.user || sData.user.role !== "customer") {
        setUser(sData.user ?? null);
        return;
      }
      setUser(sData.user);
      setProfile(sData.customerProfile);
      setNotifications(sData.notifications ?? []);

      const iRes = await fetch("/api/incidents", { cache: "no-store" });
      if (iRes.ok) {
        const iData = await iRes.json();
        setIncidents(iData.incidents ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { connected } = usePlatformSync(loadData);

  const activeIncidents = useMemo(
    () => incidents.filter((i) => !["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(i.status)),
    [incidents]
  );

  const selectedIncident =
    incidents.find((i) => i.id === selectedId) ?? activeIncidents[0] ?? incidents[0] ?? null;

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
  }

  if (loading) {
    return <div className="mx-auto max-w-6xl p-6 text-xs text-slate-500">Loading ROADRESQ...</div>;
  }

  if (!user || user.role !== "customer") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="rounded border border-slate-200 bg-white p-6 text-center text-xs">
          <p className="font-bold text-slate-900">Motorist session required</p>
          <Link href="/login" className="mt-3 inline-block rounded bg-slate-950 px-4 py-2 font-semibold text-white">
            Sign In
          </Link>
        </div>
      </div>
    );
  }

  const centerLat = profile?.lat ?? DEFAULT_HUB_COORDS.lat;
  const centerLng = profile?.lng ?? DEFAULT_HUB_COORDS.lng;

  return (
    <div className="min-h-screen bg-[#F4F6F8] pb-24 sm:pb-10">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-2.5 sm:px-6">
          <Link href="/" className="min-w-0">
            <BrandMark size="sm" subtitle="MOTORIST DISPATCH" />
          </Link>

          <nav className="hidden items-center gap-1 sm:flex">
            {[
              { id: "track", label: "Live Tracking" },
              { id: "new", label: "Request Rescue" },
              { id: "stations", label: "ChargeHop Stations" },
              { id: "history", label: "History & Payments" },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as CustomerTab)}
                className={`rounded px-3 py-1.5 text-xs font-semibold ${
                  tab === item.id ? "bg-slate-950 text-white" : "text-slate-600 hover:bg-slate-100"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-1 font-mono text-[10px]">
              <span className={`h-1.5 w-1.5 rounded-full ${connected ? "bg-emerald-500" : "bg-amber-500"}`} />
              {connected ? "LIVE" : "SYNC"}
            </span>
            <NotificationsBell notifications={notifications} onMarkRead={loadData} />
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded border border-slate-200 p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-5 sm:px-6">
        {tab === "new" && (
          <IncidentWizard
            initialService={wizardService}
            defaultLocation={{
              areaName: profile?.defaultArea || DEFAULT_HUB_COORDS.areaName,
              address: profile?.defaultAddress || DEFAULT_HUB_COORDS.address,
              lat: centerLat,
              lng: centerLng,
              source: "MAP_PIN",
            }}
            savedAddresses={profile?.savedAddresses ?? []}
            onCancel={() => setTab("track")}
            onCreated={async (id) => {
              setSelectedId(id);
              setTab("track");
              await loadData();
            }}
          />
        )}

        {tab === "stations" && (
          <StationDiscovery
            userLat={centerLat}
            userLng={centerLng}
            onRequestMobileCharge={() => {
              setWizardService("mobile-ev-charging");
              setTab("new");
            }}
          />
        )}

        {tab === "track" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="no-scrollbar flex max-w-full gap-1.5 overflow-x-auto pb-1">
                {incidents.slice(0, 6).map((inc) => (
                  <button
                    key={inc.id}
                    type="button"
                    onClick={() => setSelectedId(inc.id)}
                    className={`shrink-0 rounded border px-3 py-1.5 font-mono text-xs font-semibold ${
                      selectedIncident?.id === inc.id
                        ? "border-slate-950 bg-slate-950 text-white"
                        : "border-slate-200 bg-white text-slate-700"
                    }`}
                  >
                    {inc.referenceCode} ({inc.dispatches.length})
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => setTab("new")}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded bg-amber-600 px-3.5 py-1.5 text-xs font-bold text-white"
              >
                <PlusCircle className="h-3.5 w-3.5" /> New Incident
              </button>
            </div>

            {selectedIncident ? (
              <IncidentTracker incident={selectedIncident} nowMs={nowMs} onRefresh={loadData} />
            ) : (
              <div className="rounded border border-slate-200 bg-white p-8 text-center text-xs text-slate-600">
                <p>No active incidents. Need roadside rescue or ChargeHop mobile EV charging?</p>
                <button
                  type="button"
                  onClick={() => setTab("new")}
                  className="mt-3 min-h-[42px] rounded bg-amber-600 px-5 py-2 font-bold text-white"
                >
                  Request Assistance
                </button>
              </div>
            )}
          </div>
        )}

        {tab === "history" && (
          <CustomerHistoryTab
            incidents={incidents}
            onSelectIncident={(id) => {
              setSelectedId(id);
              setTab("track");
            }}
          />
        )}
      </main>

      <nav className="safe-pb fixed bottom-0 left-0 right-0 z-30 grid grid-cols-4 border-t border-slate-200 bg-white sm:hidden">
        {[
          { id: "track", label: "Track", icon: Compass },
          { id: "new", label: "Rescue", icon: PlusCircle },
          { id: "stations", label: "ChargeHop", icon: Zap },
          { id: "history", label: "History", icon: History },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as CustomerTab)}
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

export default function CustomerPage() {
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading...</div>}>
      <CustomerPortalContent />
    </Suspense>
  );
}
