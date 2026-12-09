"use client";

import { useTelemetry } from "../hooks/useTelemetry";
import { TelemetryBar } from "../components/TelemetryBar";
import { ChaosArena } from "@/components/ChaosArena";
import CopilotChat from "@/components/CopilotChat";
import { MyOrders } from "@/components/MyOrders";

export default function HomePage() {
  const { data, isConnected } = useTelemetry();

  return (
    <div className="min-h-screen text-[#231f1d] pb-16">
      <TelemetryBar data={data} isConnected={isConnected} />

      <main className="mx-auto max-w-5xl px-4 sm:px-6 pt-6 space-y-6">
        <header className="text-center space-y-2 py-2">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#DFDBD2] bg-[#FDFBF7]/90 px-3 py-1 font-mono text-[11px] uppercase tracking-wider text-[#6F6860] shadow-[0_2px_0_#E6E1D6]">
            <span
              className={`h-2 w-2 rounded-full ${
                isConnected ? "bg-emerald-500" : "bg-rose-500"
              }`}
            />
            SSE Stream {isConnected ? "Online" : "Offline"}
          </div>
          <h1 className="text-3xl sm:text-4xl font-semibold tracking-tight text-[#231f1d]">
            Last-Write Concurrency Arena
          </h1>
          <p className="text-sm text-[#6F6860] max-w-xl mx-auto">
            Watch race conditions break naive checkouts, then compare with
            atomic row locking and Redis idempotency in real time.
          </p>
        </header>

        <ChaosArena />
        <MyOrders />
        <CopilotChat />
      </main>
    </div>
  );
}