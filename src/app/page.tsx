import Link from "next/link";
import {
  ArrowRight,
  BatteryCharging,
  GitBranch,
  MapPin,
  ShieldCheck,
  Wrench,
  Zap,
} from "lucide-react";
import { BrandMark } from "@/components/brand-mark";
import { DispatchPreviewPanel } from "@/components/landing/dispatch-preview";
import { ServiceIcon } from "@/components/service-icon";
import { getServicesByDivision } from "@/lib/services";

export default function LandingPage() {
  const roadresqServices = getServicesByDivision("ROADRESQ");
  const chargehopServices = getServicesByDivision("CHARGEHOP");

  return (
    <div className="min-h-screen bg-[#F4F6F8] text-slate-950">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
          <Link href="/" className="min-w-0">
            <BrandMark size="sm" subtitle="ROADSIDE & EV RESCUE OS" />
          </Link>

          <nav className="hidden items-center gap-6 text-xs font-semibold text-slate-600 md:flex">
            <a href="#roadresq" className="hover:text-slate-950">ROADRESQ</a>
            <a href="#chargehop" className="hover:text-cyan-700">CHARGEHOP</a>
            <a href="#dispatch" className="hover:text-slate-950">Dispatch Engine</a>
            <Link href="/admin" className="hover:text-slate-950">Operations</Link>
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <Link
              href="/login"
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className={
                "inline-flex items-center gap-1 rounded bg-slate-950 " +
                "px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              }
            >
              Join <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-8 px-4 py-10 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-16">
          <div className="lg:col-span-7">
            <div
              className={
                "inline-flex items-center gap-2 rounded border border-slate-200 " +
                "bg-slate-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-700"
              }
            >
              <span className="h-1.5 w-1.5 rounded-full bg-amber-600" />
              Unified Roadside &amp; EV Mobility Dispatch
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-950 sm:text-5xl sm:leading-[1.06]">
              Stranded to Rescued. One Operating System.
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-base">
              ROADRESQ coordinates verified mechanics, towing rigs, tyre crews, and fuel
              units. CHARGEHOP runs EV mobile charging and station discovery on the same
              server-authoritative dispatch engine.
            </p>

            <div className="mt-6 grid grid-cols-1 gap-2.5 sm:flex sm:flex-wrap">
              <Link
                href="/customer"
                className={
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded bg-amber-600 " +
                  "px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-white hover:bg-amber-700"
                }
              >
                <MapPin className="h-4 w-4" /> Request Roadside / EV Rescue
              </Link>
              <Link
                href="/provider"
                className={
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded border border-slate-300 " +
                  "bg-white px-5 py-2.5 text-xs font-bold uppercase tracking-wide text-slate-900 hover:bg-slate-50"
                }
              >
                <Wrench className="h-4 w-4" /> Responder Console
              </Link>
              <Link
                href="/customer?tab=stations"
                className={
                  "inline-flex min-h-[44px] items-center justify-center gap-2 rounded border border-cyan-300 " +
                  "bg-cyan-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-cyan-900 hover:bg-cyan-100"
                }
              >
                <Zap className="h-4 w-4 text-cyan-700" /> ChargeHop Map
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <DispatchPreviewPanel />
          </div>
        </div>
      </section>

      <section id="roadresq" className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-12">
        <div className="flex items-end justify-between gap-2">
          <div>
            <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-amber-700">
              ROADRESQ DIVISION
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-950 sm:text-2xl">
              Emergency Roadside Services
            </h2>
          </div>
          <Link href="/customer" className="text-xs font-semibold text-slate-900 hover:text-amber-600">
            Open Dispatch →
          </Link>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {roadresqServices.map((svc) => (
            <Link
              key={svc.id}
              href={`/customer?service=${svc.id}`}
              className="group rounded border border-slate-200 bg-white p-4 transition hover:border-slate-950"
            >
              <div className="flex items-center justify-between">
                <div className="flex h-8 w-8 items-center justify-center rounded border border-amber-200 bg-amber-50 text-amber-700">
                  <ServiceIcon serviceId={svc.id} className="h-4 w-4" />
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  ~{svc.typicalEtaMinutes}m · {svc.typicalPriceRange}
                </span>
              </div>
              <h3 className="mt-3 text-sm font-bold text-slate-950 group-hover:text-amber-700">
                {svc.name}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">{svc.shortDesc}</p>
            </Link>
          ))}
        </div>
      </section>

      <section id="chargehop" className="border-y border-slate-200 bg-white py-10 sm:py-12">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex items-end justify-between gap-2">
            <div>
              <p className="font-mono text-[11px] font-bold uppercase tracking-wider text-cyan-700">
                CHARGEHOP DIVISION
              </p>
              <h2 className="mt-1 text-xl font-bold text-slate-950 sm:text-2xl">
                Mobile EV Charging &amp; Station Discovery
              </h2>
            </div>
            <Link
              href="/customer?tab=stations"
              className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 hover:text-cyan-900"
            >
              <Zap className="h-3.5 w-3.5" /> Live Stations
            </Link>
          </div>

          <div className="mt-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {chargehopServices.map((svc) => (
              <Link
                key={svc.id}
                href={`/customer?service=${svc.id}`}
                className="group rounded border border-cyan-200 bg-cyan-50/30 p-4 transition hover:border-cyan-700 hover:bg-white"
              >
                <div className="flex items-center justify-between">
                  <div className="flex h-8 w-8 items-center justify-center rounded border border-cyan-200 bg-white text-cyan-700">
                    <ServiceIcon serviceId={svc.id} className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-[11px] text-cyan-800">{svc.typicalPriceRange}</span>
                </div>
                <h3 className="mt-3 text-sm font-bold text-slate-950">{svc.name}</h3>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{svc.shortDesc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          <div className="rounded border border-slate-200 bg-white p-5">
            <GitBranch className="h-4 w-4 text-slate-900" />
            <h3 className="mt-2.5 text-sm font-bold">Auditable 12-State Lifecycle</h3>
            <p className="mt-1 text-xs text-slate-600">
              Every transition from CREATED through PROVIDER_EN_ROUTE to COMPLETED is validated
              server-side with timestamped audit logs.
            </p>
          </div>
          <div className="rounded border border-slate-200 bg-white p-5">
            <BatteryCharging className="h-4 w-4 text-cyan-700" />
            <h3 className="mt-2.5 text-sm font-bold">EV Connector Matching</h3>
            <p className="mt-1 text-xs text-slate-600">
              Matches CCS2, Type-2, CHAdeMO, and GB/T vehicles strictly with compatible mobile
              chargers and active ChargeHop bays.
            </p>
          </div>
          <div className="rounded border border-slate-200 bg-white p-5">
            <ShieldCheck className="h-4 w-4 text-emerald-700" />
            <h3 className="mt-2.5 text-sm font-bold">Race-Safe Concurrency</h3>
            <p className="mt-1 text-xs text-slate-600">
              Per-incident mutex locking prevents duplicate assignments, stale offer accepts, and
              simultaneous acceptance races.
            </p>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white">
        <div
          className={
            "mx-auto flex max-w-6xl flex-col gap-3 px-4 py-6 text-xs text-slate-500 " +
            "sm:flex-row sm:items-center sm:justify-between sm:px-6"
          }
        >
          <BrandMark size="sm" />
          <div className="flex flex-wrap gap-5 font-medium text-slate-600">
            <Link href="/login" className="hover:text-slate-950">Sign In</Link>
            <Link href="/register" className="hover:text-slate-950">Register</Link>
            <Link href="/customer" className="hover:text-slate-950">Customer</Link>
            <Link href="/provider" className="hover:text-slate-950">Provider</Link>
            <Link href="/admin" className="hover:text-slate-950">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
