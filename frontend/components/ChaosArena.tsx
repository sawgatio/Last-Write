"use client";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";

export function ChaosArena() {
  const { getToken } = useAuth();
  const [logs, setLogs] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Arena Config Strip state (strings so backspacing & typing never fight you)
  const [stock, setStock] = useState<string>("10");
  const [price, setPrice] = useState<string>("100");
  const [virtualUsers, setVirtualUsers] = useState<string>("10");
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  async function handleApplyConfig(e: React.FormEvent) {
    e.preventDefault();
    setIsSaving(true);
    setConfigMsg(null);
    try {
      const res = await authFetch("/api/arena/config", getToken, {
        method: "PATCH",
        body: JSON.stringify({ stock, price, virtualUsers }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to update config");
      setConfigMsg(
        `Config applied: ${stock} stock | ₹${price} | ${virtualUsers} bots`
      );
    } catch (err: any) {
      setConfigMsg(`ERROR: ${err.message}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function runBurst(mode: "NAIVE" | "ATOMIC" | "REPLAY") {
    setIsRunning(true);
    setLogs([]);

    const count =
      mode === "REPLAY" ? 5 : Math.max(1, Number(virtualUsers) || 1);
    const path =
      mode === "NAIVE" ? "/api/checkout/naive" : "/api/checkout/atomic";
    const sharedKey = crypto.randomUUID();

    try {
      const requests = Array.from({ length: count }).map(async (_, i) => {
        const key = mode === "REPLAY" ? sharedKey : crypto.randomUUID();
        const res = await authFetch(path, getToken, {
          method: "POST",
          headers: { "Idempotency-Key": key },
          body: JSON.stringify({
            productId: "test-product-id",
            quantity: 1,
          }),
        });

        const data = await res.json();
        const cacheHeader = res.headers.get("x-cache-lookup") ?? "MISS";
        return `[#${i + 1}] ${mode} -> HTTP ${res.status} (Cache: ${cacheHeader}) | ${JSON.stringify(data)}`;
      });

      const results = await Promise.all(requests);
      setLogs(results);
    } catch (error: any) {
      console.log("Error", error);
    } finally {
      setIsRunning(false);
    }
  }

  const displayUsers = Math.max(1, Number(virtualUsers) || 1);

  return (
    <div className="p-4 border border-zinc-900 font-mono space-y-4">
      {/* Arena Config Strip */}
      <form
        onSubmit={handleApplyConfig}
        className="flex flex-wrap items-end gap-3 border-b border-zinc-300 pb-4 text-xs"
      >
        <label className="flex flex-col gap-1">
          <span>Stock</span>
          <input
            type="text"
            inputMode="numeric"
            value={stock}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setStock(e.target.value)}
            className="w-24 border border-zinc-900 bg-white px-2 py-1"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span>Price (₹)</span>
          <input
            type="text"
            inputMode="decimal"
            value={price}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setPrice(e.target.value)}
            className="w-28 border border-zinc-900 bg-white px-2 py-1"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span>Virtual Users</span>
          <input
            type="text"
            inputMode="numeric"
            value={virtualUsers}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setVirtualUsers(e.target.value)}
            className="w-24 border border-zinc-900 bg-white px-2 py-1"
          />
        </label>

        <button
          type="submit"
          disabled={isSaving || isRunning}
          className="border border-zinc-900 bg-zinc-900 text-white px-3 py-1.5 cursor-pointer disabled:opacity-50"
        >
          {isSaving ? "Applying..." : "Apply Config"}
        </button>

        {configMsg && <span className="text-xs font-bold">{configMsg}</span>}
      </form>

      {/* Chaos Trigger Buttons */}
      <div className="flex gap-3">
        <button
          className="border bg-black text-white px-3 py-1 cursor-pointer disabled:opacity-50"
          onClick={() => runBurst("NAIVE")}
          disabled={isRunning}
        >
          {displayUsers}x Naive Burst
        </button>

        <button
          className="border bg-black text-white px-3 py-1 cursor-pointer disabled:opacity-50"
          onClick={() => runBurst("ATOMIC")}
          disabled={isRunning}
        >
          {displayUsers}x Atomic Burst
        </button>

        <button
          className="border bg-black text-white px-3 py-1 cursor-pointer disabled:opacity-50"
          onClick={() => runBurst("REPLAY")}
          disabled={isRunning}
        >
          5x Idempotency Replay
        </button>
      </div>

      <div className="bg-zinc-900 text-emerald-400 p-4 text-xs space-y-1 max-h-64 overflow-y-auto">
        {logs.length === 0 ? (
          <p>Click a burst button above to stress-test the backend...</p>
        ) : (
          logs.map((log, index) => <div key={index}>{log}</div>)
        )}
      </div>
    </div>
  );
}