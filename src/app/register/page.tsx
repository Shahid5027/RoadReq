"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Truck, User } from "lucide-react";
import { ProviderRegFields } from "@/components/auth/provider-reg-fields";
import { BrandMark } from "@/components/brand-mark";
import { LocationPicker, SelectedLocationValue } from "@/components/location-picker";
import { DEFAULT_HUB_COORDS } from "@/lib/geo";
import { EvConnectorType, ProviderType, ServiceCategoryId } from "@/types/services";

export default function RegisterPage() {
  const router = useRouter();
  const [role, setRole] = useState<"customer" | "provider">("customer");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [location, setLocation] = useState<SelectedLocationValue>({
    ...DEFAULT_HUB_COORDS,
    source: "MAP_PIN",
  });

  const [businessName, setBusinessName] = useState("");
  const [providerTypes, setProviderTypes] = useState<ProviderType[]>(["mechanic"]);
  const [services, setServices] = useState<ServiceCategoryId[]>(["breakdown-assistance"]);
  const [serviceRadiusKm, setServiceRadiusKm] = useState(15);
  const [maxActiveJobs, setMaxActiveJobs] = useState(3);
  const [is24x7, setIs24x7] = useState(true);
  const [openTime, setOpenTime] = useState("06:00");
  const [closeTime, setCloseTime] = useState("23:00");
  const [evConnectors, setEvConnectors] = useState<EvConnectorType[]>(["CCS2", "TYPE_2"]);
  const [maxChargingKw, setMaxChargingKw] = useState(60);
  const [identityNote, setIdentityNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleItem<T>(list: T[], item: T, setter: (next: T[]) => void) {
    setter(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (role === "provider" && (providerTypes.length === 0 || services.length === 0)) {
      setError("Select at least one provider type and one supported service.");
      return;
    }

    setSubmitting(true);
    try {
      const payload =
        role === "customer"
          ? {
              role,
              name,
              email,
              phone,
              password,
              areaName: location.areaName,
              address: location.address,
              lat: location.lat,
              lng: location.lng,
              locationSource: location.source,
            }
          : {
              role,
              fullName: name,
              email,
              phone,
              password,
              businessName,
              areaName: location.areaName,
              address: location.address,
              lat: location.lat,
              lng: location.lng,
              providerTypes,
              services,
              serviceRadiusKm,
              maxActiveJobs,
              operatingHours: {
                is24x7,
                openTime,
                closeTime,
                activeDays: [0, 1, 2, 3, 4, 5, 6],
              },
              evConnectors,
              maxChargingKw,
              mobileBatteryKwh: evConnectors.length > 0 ? 40 : 0,
              fuelTypes: providerTypes.includes("fuel_delivery")
                ? ["PETROL", "DIESEL"]
                : [],
              identityDocumentNote: identityNote || undefined,
            };

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Registration failed");
        return;
      }
      router.push(role === "provider" ? "/provider" : "/customer");
      router.refresh();
    } catch {
      setError("Network error during registration");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F8FAFC] px-4 py-8">
      <div className="mx-auto max-w-3xl space-y-5">
        <div className="flex items-center justify-between">
          <Link href="/">
            <BrandMark subtitle="ONBOARDING" />
          </Link>
          <Link href="/login" className="text-xs font-semibold text-slate-700 hover:text-slate-950">
            Already registered? Sign In
          </Link>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5 rounded-md border border-slate-200 bg-white p-6">
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setRole("customer")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded border py-2.5 text-xs font-bold ${
                role === "customer"
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <User className="h-4 w-4" /> Motorist / EV Owner
            </button>
            <button
              type="button"
              onClick={() => setRole("provider")}
              className={`flex min-h-[44px] items-center justify-center gap-2 rounded border py-2.5 text-xs font-bold ${
                role === "provider"
                  ? "border-slate-950 bg-slate-950 text-white"
                  : "border-slate-300 bg-white text-slate-700"
              }`}
            >
              <Truck className="h-4 w-4" /> Service / EV Provider
            </button>
          </div>

          {error && (
            <div className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Phone</label>
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98450 00000"
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Email</label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700">Password</label>
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-700">
              {role === "provider" ? "Base Dispatch Coordinates" : "Default Location"}
            </label>
            <LocationPicker value={location} onChange={setLocation} heightClass="h-48" />
          </div>

          {role === "provider" && (
            <ProviderRegFields
              businessName={businessName}
              setBusinessName={setBusinessName}
              providerTypes={providerTypes}
              toggleProviderType={(t) => toggleItem(providerTypes, t, setProviderTypes)}
              services={services}
              toggleService={(s) => toggleItem(services, s, setServices)}
              serviceRadiusKm={serviceRadiusKm}
              setServiceRadiusKm={setServiceRadiusKm}
              maxActiveJobs={maxActiveJobs}
              setMaxActiveJobs={setMaxActiveJobs}
              is24x7={is24x7}
              setIs24x7={setIs24x7}
              openTime={openTime}
              setOpenTime={setOpenTime}
              closeTime={closeTime}
              setCloseTime={setCloseTime}
              evConnectors={evConnectors}
              toggleConnector={(c) => toggleItem(evConnectors, c, setEvConnectors)}
              maxChargingKw={maxChargingKw}
              setMaxChargingKw={setMaxChargingKw}
              identityNote={identityNote}
              setIdentityNote={setIdentityNote}
            />
          )}

          <button
            type="submit"
            disabled={submitting}
            className={
              "min-h-[44px] w-full rounded bg-slate-950 py-2.5 text-sm font-semibold " +
              "text-white hover:bg-slate-800 disabled:opacity-50"
            }
          >
            {submitting
              ? "Creating Account..."
              : role === "provider"
                ? "Register Provider Unit"
                : "Create Motorist Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
