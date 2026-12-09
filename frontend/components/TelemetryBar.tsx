"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth, UserButton } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import type { TelemetryData } from "../hooks/useTelemetry";

interface TelemetryBarProps {
  data: TelemetryData | null;
  isConnected: boolean;
}

export function TelemetryBar({ data, isConnected }: TelemetryBarProps) {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [isResetting, setIsResetting] = useState<boolean>(false);
  const [role, setRole] = useState<string>("USER");

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setRole("GUEST DEMO");
      return;
    }
    setRole("USER");
    authFetch("/api/auth/me", getToken)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (json?.user?.role) setRole(json.user.role);
      })
      .catch(() => {});
  }, [getToken, isLoaded, isSignedIn]);

  async function handleReset() {
    setIsResetting(true);
    try {
      await authFetch("/api/telemetry/reset", getToken, { method: "POST" });
    } catch (error: any) {
      console.error("Got an error", error);
    } finally {
      setIsResetting(false);
    }
  }

  return (
    <nav className="mx-auto max-w-5xl px-4 sm:px-6 pt-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand Pill */}
        <div className="flex items-center gap-2.5 rounded-xl border border-[#E5E0D5] bg-[#FDFBF7] px-3.5 py-2 shadow-[0_2px_0_#E6E1D6]">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              isConnected ? "bg-emerald-500" : "bg-rose-500"
            }`}
          />
          <span className="font-semibold text-sm tracking-tight text-[#231f1d]">
            Last-Write
          </span>
          <span className="rounded-md bg-[#231f1d] px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#FAF8F3]">
            {role}
          </span>
        </div>

        {/* Center Telemetry Pill */}
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#E5E0D5] bg-[#FDFBF7]/95 px-4 py-2 font-mono text-xs text-[#4A443F] shadow-[0_2px_0_#E6E1D6]">
          <span
            className={
              (data?.stock ?? 0) < 0 ? "text-rose-600 font-bold" : "font-medium"
            }
          >
            Stock:{" "}
            <strong className="text-[#231f1d]">{data?.stock ?? "--"}</strong>
          </span>
          <span className="text-[#D6D0C4]">•</span>
          <span>
            Wallet:{" "}
            <strong className="text-[#231f1d]">
              ₹{data ? (data.walletBalance / 100).toFixed(2) : "--"}
            </strong>
          </span>
          <span className="text-[#D6D0C4]">•</span>
          <span>
            Orders:{" "}
            <strong className="text-[#231f1d]">
              {data?.ordersCreated ?? "--"}
            </strong>
          </span>
          <span className="hidden sm:inline text-[#D6D0C4]">•</span>
          <span className="hidden sm:inline">
            Queue:{" "}
            <strong className="text-[#231f1d]">
              {data?.queue.completed ?? 0}
            </strong>{" "}
            ok /{" "}
            <strong className="text-[#231f1d]">
              {data?.queue.failed ?? 0}
            </strong>{" "}
            fail
          </span>
        </div>

        {/* Auth / Admin Actions */}
        <div className="flex items-center gap-2.5">
          {role === "ADMIN" && isSignedIn && (
            <button
              onClick={handleReset}
              disabled={isResetting}
              className="btn-cream rounded-xl px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
            >
              {isResetting ? "Resetting..." : "Reset Arena"}
            </button>
          )}
          {isLoaded && isSignedIn ? (
            <UserButton />
          ) : (
            <Link
              href="/sign-in"
              className="btn-cream rounded-xl px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider"
            >
              Sign In
            </Link>
          )}
        </div>
      </div>
    </nav>
  );
}