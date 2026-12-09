"use client";

import { useEffect, useState } from "react";
import { useAuth, UserButton } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import type { TelemetryData } from "../hooks/useTelemetry";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { LiquidGlassLogoReveal } from "@/components/ui/liquid-glass-logo-reveal";

interface TelemetryBarProps {
  isConnected: boolean;
}

export function TelemetryBar({ isConnected }: TelemetryBarProps) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [role, setRole] = useState<string>("GUEST DEMO");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      queueMicrotask(() => setRole("GUEST DEMO"));
      return;
    }
    let cancelled = false;
    authFetch("/api/auth/me", getToken)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (!cancelled) {
          setRole(json?.user?.role || "USER");
        }
      })
      .catch(() => {
        if (!cancelled) setRole("USER");
      });
    return () => {
      cancelled = true;
    };
  }, [getToken, isLoaded, isSignedIn]);

  async function handleReset() {
    setIsResetting(true);
    try {
      await authFetch("/api/telemetry/reset", getToken, { method: "POST" });
      window.dispatchEvent(new Event("racecart:arena-reset"));
    } catch (error: unknown) {
      console.error("Got an error", error);
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <nav className="mx-auto max-w-5xl px-4 sm:px-6 pt-5">
      <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/85 backdrop-blur-md px-4 py-2.5 shadow-[0_4px_20px_rgba(28,25,23,0.04),0_2px_0_#E6E1D6]">
        {/* Brand + Liquid Glass LW Logo */}
        <div className="flex items-center gap-3">
          <div className="overflow-hidden rounded-xl border border-[#DFDBD2] bg-[#fdfbf7] shadow-sm">
            <LiquidGlassLogoReveal
              size={44}
              background="#fdfbf7"
              logoColor="#2179b5"
              loop={true}
            />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm sm:text-base tracking-tight text-[#231f1d]">
                Last-Write
              </span>
              <span className="rounded-md bg-[#231f1d] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F3]">
                {role}
              </span>
            </div>
            <span className="text-[11px] text-[#6F6860] hidden sm:block">
              Atomic Checkout &amp; Idempotency Lab
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#E5E0D5] bg-white/70 px-3 py-1 font-mono text-[11px] font-medium text-[#4A443F]">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                isConnected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
              }`}
            />
            {isConnected ? "STREAM ONLINE" : "OFFLINE"}
          </div>

          {role === "ADMIN" && isSignedIn && (
            <LiquidButton
              variant="cream"
              size="sm"
              loading={isResetting}
              onClick={handleReset}
            >
              Reset Arena
            </LiquidButton>
          )}

          {isLoaded && isSignedIn ? (
            <div className="flex items-center">
              <UserButton />
            </div>
          ) : (
            <LiquidButton variant="cream" size="sm" href="/sign-in">
              Sign In
            </LiquidButton>
          )}
        </div>
      </div>
    </nav>
  );
}

interface TelemetryMetricsProps {
  data: TelemetryData | null;
  isConnected: boolean;
}

export function TelemetryMetrics({ data, isConnected }: TelemetryMetricsProps) {
  const stock = data?.stock;
  const isOversold = (stock ?? 0) < 0;
  const isSoldOut = stock === 0;
  const walletRupees = data ? (data.walletBalance / 100).toFixed(2) : "--";

  return (
    <section
      aria-label="Live Arena Metrics"
      className="grid grid-cols-2 lg:grid-cols-4 gap-3.5"
    >
      {/* Live Stock Card */}
      <div
        className={`rounded-2xl border p-4 backdrop-blur-md transition-colors shadow-[0_3px_0_#E6E1D6] ${
          isOversold
            ? "border-rose-300 bg-rose-50/90"
            : "border-[#E5E0D5] bg-[#FDFBF7]/90"
        }`}
      >
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            Inventory Stock
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              isOversold
                ? "bg-rose-600 text-white"
                : isSoldOut
                  ? "bg-amber-200 text-amber-900"
                  : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {isOversold ? "Oversold" : isSoldOut ? "Sold Out" : "Available"}
          </span>
        </div>
        <div
          className={`mt-2 font-mono text-2xl sm:text-3xl font-bold tracking-tight ${
            isOversold ? "text-rose-600" : "text-[#231f1d]"
          }`}
        >
          {stock ?? "--"}
        </div>
        <p className="mt-1 text-[11px] text-[#6F6860]">
          {isOversold
            ? "Race condition oversold stock!"
            : "Units left in current arena"}
        </p>
      </div>

      {/* Wallet Balance Card (Highlighted Sky-Blue Accent) */}
      <div className="rounded-2xl border border-[#96d5fc] bg-gradient-to-br from-[#eaf7ff]/95 via-[#f4fbff]/90 to-[#fdfbf7]/95 p-4 backdrop-blur-md shadow-[0_4px_16px_rgba(33,121,181,0.10),0_3px_0_#bfe3fa]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#1e5a85] font-semibold">
            Wallet Pool
          </span>
          <span className="rounded-full bg-[#66c5ff]/35 border border-[#3194d6]/30 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#14476e]">
            Virtual Buyers
          </span>
        </div>
        <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold tracking-tight text-[#123957]">
          ₹{walletRupees}
        </div>
        <p className="mt-1 text-[11px] text-[#3b6a8c]">
          Combined balance across {data?.virtualUsers ?? 10} bots
        </p>
      </div>

      {/* Orders Created Card */}
      <div className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 p-4 backdrop-blur-md shadow-[0_3px_0_#E6E1D6]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            Orders Created
          </span>
          <span className="rounded-full bg-[#EFEBE2] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase text-[#5A534C]">
            Ledger
          </span>
        </div>
        <div className="mt-2 font-mono text-2xl sm:text-3xl font-bold tracking-tight text-[#231f1d]">
          {data?.ordersCreated ?? "--"}
        </div>
        <p className="mt-1 text-[11px] text-[#6F6860]">
          Verified order receipts recorded
        </p>
      </div>

      {/* BullMQ Queue Card */}
      <div className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 p-4 backdrop-blur-md shadow-[0_3px_0_#E6E1D6]">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            Worker Queue
          </span>
          <span
            className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase ${
              isConnected
                ? "bg-sky-100 text-sky-800"
                : "bg-zinc-200 text-zinc-700"
            }`}
          >
            BullMQ
          </span>
        </div>
        <div className="mt-2 flex items-baseline gap-3 font-mono">
          <span className="text-2xl sm:text-3xl font-bold text-emerald-700">
            {data?.queue.completed ?? 0}
            <span className="ml-1 text-xs font-medium text-[#6F6860]">OK</span>
          </span>
          <span className="text-[#D6D0C4]">/</span>
          <span className="text-xl sm:text-2xl font-bold text-rose-600">
            {data?.queue.failed ?? 0}
            <span className="ml-1 text-xs font-medium text-[#6F6860]">FAIL</span>
          </span>
        </div>
        <p className="mt-1 text-[11px] text-[#6F6860]">
          Waiting: {data?.queue.waiting ?? 0} • Active: {data?.queue.active ?? 0}
        </p>
      </div>
    </section>
  );
}
