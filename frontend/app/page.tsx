"use client";

import { useTelemetry } from "../hooks/useTelemetry";
import { TelemetryBar, TelemetryMetrics } from "../components/TelemetryBar";
import { ChaosArena } from "@/components/ChaosArena";
import CopilotChat from "@/components/CopilotChat";
import { MyOrders } from "@/components/MyOrders";

export default function HomePage() {
  const { data, isConnected } = useTelemetry();

  return (
    <div className="min-h-screen text-[#231f1d] pb-16">
      <TelemetryBar isConnected={isConnected} />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-8 space-y-6">
        <header className="text-center space-y-3 py-1">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DFDBD2]/90 bg-white/65 backdrop-blur-md px-3.5 py-1 font-mono text-[11px] uppercase tracking-wider text-[#5A534C] shadow-[0_2px_10px_rgba(33,121,181,0.08)]">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? "bg-emerald-500 animate-pulse" : "bg-rose-500"
              }`}
            />
            SSE Telemetry {isConnected ? "Live" : "Offline"}
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#231f1d]">
            Last-Write Concurrency Arena
          </h1>
          <p className="text-sm text-[#6F6860] max-w-xl mx-auto">
            Watch race conditions break naive checkouts, then compare with
            atomic row locking and Redis idempotency in real time.
          </p>
        </header>

        <TelemetryMetrics data={data} isConnected={isConnected} />
        <ChaosArena />
        <MyOrders />
        <CopilotChat />
      </main>
    </div>
  );
}