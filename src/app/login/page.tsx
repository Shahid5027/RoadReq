"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Eye, EyeOff, KeyRound, ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/brand-mark";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = searchParams.get("next");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPass, setShowPass] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function routeForRole(role: string) {
    if (nextPath && nextPath.startsWith("/")) return nextPath;
    if (role === "provider") return "/provider";
    if (role === "admin") return "/admin";
    return "/customer";
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign in failed");
        return;
      }
      router.push(routeForRole(data.user.role));
      router.refresh();
    } catch {
      setError("Network error while signing in");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F4F6F8] lg:grid lg:grid-cols-12">
      <div className="hidden bg-slate-950 p-10 text-white lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <Link href="/">
          <div className="inline-flex items-center gap-2 rounded border border-slate-800 bg-slate-900 px-3 py-1.5">
            <span className="text-sm font-bold tracking-tight text-white">ROADRESQ</span>
            <span className="text-slate-500">×</span>
            <span className="text-sm font-bold tracking-tight text-cyan-400">CHARGEHOP</span>
          </div>
        </Link>

        <div className="space-y-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
            Unified Dispatch OS
          </p>
          <h2 className="text-3xl font-bold leading-tight">
            Roadside rescue and mobile EV charging, coordinated in real time.
          </h2>
          <p className="text-sm text-slate-400">
            Role-separated access for stranded motorists, field responders, ChargeHop station
            operators, and operations commanders.
          </p>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-400">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          Scrypt + HMAC-SHA256 HttpOnly Session Security
        </div>
      </div>

      <div className="flex min-h-screen flex-col justify-center px-4 py-10 sm:px-6 lg:col-span-7">
        <div className="mx-auto w-full max-w-md space-y-5">
          <div className="flex items-center justify-between">
            <Link href="/" className="lg:hidden">
              <BrandMark size="sm" subtitle="SIGN IN" />
            </Link>
            <Link
              href="/register"
              className="ml-auto text-xs font-semibold text-slate-700 hover:text-slate-950"
            >
              Create account →
            </Link>
          </div>

          <div className="rounded border border-slate-200 bg-white p-6 sm:p-7">
            <div className="flex items-center gap-2 text-slate-950">
              <KeyRound className="h-4 w-4 text-amber-600" />
              <h1 className="text-lg font-bold">Sign in to your account</h1>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Continue to Customer Dispatch, Provider Console, or Admin Operations.
            </p>

            {error && (
              <div className="mt-4 rounded border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className={
                    "mt-1 min-h-[44px] w-full rounded border border-slate-300 px-3 py-2 " +
                    "text-sm focus:border-slate-950 focus:outline-none"
                  }
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">Password</label>
                  <Link href="/forgot-password" className="text-[11px] font-semibold text-amber-600">
                    Forgot password?
                  </Link>
                </div>
                <div className="relative mt-1">
                  <input
                    type={showPass ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter password"
                    className={
                      "min-h-[44px] w-full rounded border border-slate-300 py-2 pl-3 pr-10 " +
                      "text-sm focus:border-slate-950 focus:outline-none"
                    }
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass((s) => !s)}
                    className="absolute right-2.5 top-3 text-slate-400 hover:text-slate-700"
                    aria-label="Toggle password visibility"
                  >
                    {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className={
                  "flex min-h-[44px] w-full items-center justify-center gap-2 rounded " +
                  "bg-slate-950 px-4 py-2.5 text-sm font-semibold text-white " +
                  "hover:bg-slate-800 disabled:opacity-50"
                }
              >
                {submitting ? "Signing in..." : "Sign In"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#F4F6F8]" />}>
      <LoginForm />
    </Suspense>
  );
}
