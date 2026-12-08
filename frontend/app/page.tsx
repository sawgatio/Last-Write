"use client";

import { useTelemetry } from "../hooks/useTelemetry";
import { TelemetryBar } from "../components/TelemetryBar";
import { ChaosArena } from "@/components/ChaosArena";
import CopilotChat from "@/components/CopilotChat";
import { MyOrders } from "@/components/MyOrders";

export default function HomePage() {
  const { data, isConnected } = useTelemetry();

  return (
    <div className="min-h-screen bg-[#F8F7F4] text-zinc-900 font-mono">
      <TelemetryBar data={data} isConnected={isConnected} />

      <main className="mx-auto max-w-7xl p-6">
        <p className="text-xs text-zinc-500">
          SSE Stream Status: {isConnected ? "ONLINE" : "OFFLINE"}
        </p>
        <ChaosArena />
        <MyOrders />
        <CopilotChat />
      </main>
    </div>
  );
}