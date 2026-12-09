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
    <div className="flex items-center justify-between border-b p-4 font-mono">
      <div className="flex items-center gap-3">
        <span
          className={`inline-block h-3 w-3 rounded-full ${
            isConnected ? "bg-emerald-600" : "bg-red-600"
          }`}
        />
        <span className="border px-2 py-0.5 text-xs font-bold">{role}</span>
      </div>

      <span className={(data?.stock ?? 0) < 0 ? "text-red-600 font-bold" : ""}>
        Stock: {data?.stock ?? "--"}
      </span>
      <span>
        Wallet: ₹{data ? (data.walletBalance / 100).toFixed(2) : "--"}
      </span>
      <span>Orders: {data?.ordersCreated ?? "--"}</span>
      <span>
        Queue OK: {data?.queue.completed ?? 0} | Failed: {data?.queue.failed ?? 0}
      </span>

      <div className="flex items-center gap-3">
        {role === "ADMIN" && isSignedIn && (
          <button
            onClick={handleReset}
            disabled={isResetting}
            className="border bg-black text-white px-3 py-1 disabled:opacity-50 cursor-pointer"
          >
            {isResetting ? "Resetting..." : "Reset Arena"}
          </button>
        )}
        {isLoaded && isSignedIn ? (
          <UserButton />
        ) : (
          <Link
            href="/sign-in"
            className="border border-zinc-900 bg-zinc-900 text-white px-3 py-1 text-xs"
          >
            Sign In
          </Link>
        )}
      </div>
    </div>
  );
}