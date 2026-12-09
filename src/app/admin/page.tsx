"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { AdminMetricsPanel, OverviewMetrics, ServiceAnalytic } from "@/components/admin/admin-metrics";
import { IncidentMonitor } from "@/components/admin/incident-monitor";
import { ProviderManagement } from "@/components/admin/provider-management";
import { BrandMark } from "@/components/brand-mark";
import { InteractiveMap } from "@/components/interactive-map";
import { DEFAULT_HUB_COORDS } from "@/lib/geo";
import { usePlatformSync } from "@/lib/use-platform-sync";
import { Incident, IncidentEvent } from "@/types/incidents";
import { CustomerProfile, PublicUser } from "@/types/platform";
import { ChargingStation, ProviderProfile } from "@/types/providers";

interface AdminOverviewData {
  metrics: OverviewMetrics;
  config: { priorityWindowMs: number };
  serviceAnalytics: ServiceAnalytic[];
  providers: ProviderProfile[];
  chargingStations: ChargingStation[];
  customers: Array<PublicUser & { profile: CustomerProfile | null }>;
  incidents: Incident[];
  activityLogs: IncidentEvent[];
}

type AdminTab = "overview" | "providers" | "incidents" | "customers";

export default function AdminPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [hasAdminAccount, setHasAdminAccount] = useState(true);
  const [overview, setOverview] = useState<AdminOverviewData | null>(null);
  const [tab, setTab] = useState<AdminTab>("overview");
  const [setupName, setSetupName] = useState("");
  const [setupEmail, setSetupEmail] = useState("");
  const [setupPassword, setSetupPassword] = useState("");
  const [setupError, setSetupError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    try {
      const sRes = await fetch("/api/auth/session", { cache: "no-store" });
      const sData = await sRes.json();
      setHasAdminAccount(Boolean(sData.hasAdminAccount));

      if (!sData.user || sData.user.role !== "admin") {
        setUser(sData.user ?? null);
        setOverview(null);
        return;
      }
      setUser(sData.user);
      const ovRes = await fetch("/api/admin/overview", { cache: "no-store" });
      if (ovRes.ok) {
        setOverview(await ovRes.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const { syncMode, connected } = usePlatformSync(loadData);

  async function handleAdminSetup(e: React.FormEvent) {
    e.preventDefault();
    setSetupError(null);
    const res = await fetch("/api/auth/admin-setup", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: setupName, email: setupEmail, password: setupPassword }),
    });
    const data = await res.json();
    if (!res.ok) {
      setSetupError(data.error || "Failed to initialize admin");
      return;
    }
    await loadData();
  }

  async function handleLogout() {
    await fetch("/api/auth/session", { method: "DELETE" });
    router.push("/login");
  }

  if (loading) {
    return <div className="p-6 text-xs text-slate-500">Loading Operations Console...</div>;
  }

  if (!user || user.role !== "admin" || !overview) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
        <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6">
          <BrandMark subtitle="OPERATIONS ADMIN" />
          {!hasAdminAccount ? (
            <form onSubmit={handleAdminSetup} className="mt-5 space-y-3 text-xs">
              <h1 className="text-base font-bold text-slate-950">Initialize Operations Admin</h1>
              {setupError && <p className="text-rose-700">{setupError}</p>}
              <input
                type="text"
                required
                value={setupName}
                onChange={(e) => setSetupName(e.target.value)}
                placeholder="Commander Name"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <input
                type="email"
                required
                value={setupEmail}
                onChange={(e) => setSetupEmail(e.target.value)}
                placeholder="admin@roadresq.io"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <input
                type="password"
                required
                minLength={8}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Strong password (min 8 chars)"
                className="w-full rounded border border-slate-300 px-3 py-2"
              />
              <button type="submit" className="w-full rounded bg-slate-950 py-2 font-bold text-white">
                Create Primary Admin
              </button>
            </form>
          ) : (
            <div className="mt-5 text-xs">
              <p className="text-slate-600">Sign in with an administrator account to access operations.</p>
              <Link href="/login?next=/admin" className="mt-3 inline-block rounded bg-slate-950 px-4 py-2 font-bold text-white">
                Sign In
              </Link>
            </div>
          )}
        </div>
      </div>
    );
  }

  const activeIncidents = overview.incidents.filter(
    (i) => !["COMPLETED", "CUSTOMER_CANCELLED", "FAILED"].includes(i.status)
  );

  return (
    <div className="min-h-screen bg-[#F4F6F8] pb-12">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <Link href="/">
            <BrandMark size="sm" subtitle="OPERATIONS COMMAND" />
          </Link>
          <div className="flex items-center gap-3 text-xs">
            <span className="font-mono text-[10px] text-slate-500">
              {syncMode} · {connected ? "LIVE" : "POLL"}
            </span>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="rounded border border-slate-200 p-1.5 text-slate-600"
              aria-label="Logout"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        <div className="no-scrollbar flex gap-2 overflow-x-auto border-b border-slate-200 pb-3">
          {[
            { id: "overview", label: "Overview & Live Map" },
            { id: "providers", label: `Providers & Stations (${overview.providers.length})` },
            { id: "incidents", label: `Incidents & Disputes (${overview.incidents.length})` },
            { id: "customers", label: `Customers & Audit (${overview.customers.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as AdminTab)}
              className={`min-h-[38px] shrink-0 rounded px-3 py-1.5 text-xs font-semibold ${
                tab === t.id ? "bg-slate-950 text-white" : "border border-slate-200 bg-white text-slate-700"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "overview" && (
          <div className="space-y-5">
            <AdminMetricsPanel
              metrics={overview.metrics}
              priorityWindowMs={overview.config.priorityWindowMs}
              analytics={overview.serviceAnalytics}
              onConfigSaved={loadData}
            />
            <div className="rounded-md border border-slate-200 bg-white p-4">
              <h3 className="mb-3 text-sm font-bold text-slate-950">
                Live Operations Map (Active Incidents, Providers &amp; ChargeHop Stations)
              </h3>
              <InteractiveMap
                centerLat={activeIncidents[0]?.location.lat ?? DEFAULT_HUB_COORDS.lat}
                centerLng={activeIncidents[0]?.location.lng ?? DEFAULT_HUB_COORDS.lng}
                primaryLabel="Dispatch Center"
                incidents={activeIncidents.map((i) => ({
                  id: i.id,
                  referenceCode: i.referenceCode,
                  urgency: i.urgency,
                  lat: i.location.lat,
                  lng: i.location.lng,
                }))}
                providers={overview.providers.map((p) => ({
                  id: p.id,
                  label: p.businessName,
                  sublabel: p.providerTypes.join(", "),
                  lat: p.location.lat,
                  lng: p.location.lng,
                  isOnline: p.isOnline,
                }))}
                stations={overview.chargingStations.map((s) => ({
                  id: s.id,
                  name: s.name,
                  availablePorts: s.connectors.reduce((sum, c) => sum + c.availablePorts, 0),
                  status: s.status,
                  lat: s.lat,
                  lng: s.lng,
                }))}
                heightClass="h-80"
              />
            </div>
          </div>
        )}

        {tab === "providers" && (
          <ProviderManagement
            providers={overview.providers}
            stations={overview.chargingStations}
            onUpdate={loadData}
          />
        )}

        {tab === "incidents" && (
          <IncidentMonitor incidents={overview.incidents} onRefresh={loadData} />
        )}

        {tab === "customers" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
            <div className="space-y-2 rounded-md border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-950">Customers ({overview.customers.length})</h3>
              {overview.customers.map((c) => (
                <div key={c.id} className="border-b border-slate-100 py-2">
                  <p className="font-bold text-slate-900">{c.name}</p>
                  <p className="text-slate-600">{c.email} · {c.phone}</p>
                </div>
              ))}
            </div>
            <div className="space-y-2 rounded-md border border-slate-200 bg-white p-4">
              <h3 className="text-sm font-bold text-slate-950">Audit Event Feed</h3>
              <div className="max-h-96 space-y-1.5 overflow-y-auto">
                {overview.activityLogs.map((evt) => (
                  <div key={evt.id} className="border-b border-slate-100 py-1.5">
                    <span className="font-mono text-[10px] text-slate-400">
                      {new Date(evt.createdAt).toLocaleTimeString("en-IN")}{" "}
                    </span>
                    <span className="font-bold text-slate-900">{evt.actorName}: </span>
                    <span className="text-slate-700">{evt.message}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
