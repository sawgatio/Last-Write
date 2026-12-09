"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";

const DEFAULT_STOCK = "10";
const DEFAULT_PRICE = "100";
const DEFAULT_VIRTUAL_USERS = "10";

export function ChaosArena() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [logs, setLogs] = useState<string[]>([]);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  // Arena Config Strip state (strings so backspacing & typing never fight you)
  const [stock, setStock] = useState<string>(DEFAULT_STOCK);
  const [price, setPrice] = useState<string>(DEFAULT_PRICE);
  const [virtualUsers, setVirtualUsers] = useState<string>(DEFAULT_VIRTUAL_USERS);
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  const canCustomize = Boolean(isLoaded && isSignedIn);

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      setStock(DEFAULT_STOCK);
      setPrice(DEFAULT_PRICE);
      setVirtualUsers(DEFAULT_VIRTUAL_USERS);
      setConfigMsg(null);
      return;
    }

    authFetch("/api/arena", getToken)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        const arena = json?.data;
        if (arena) {
          setStock(String(arena.stock));
          setPrice(String(arena.pricePaisa / 100));
          setVirtualUsers(String(arena.virtualUsers));
        }
      })
      .catch(() => {});
  }, [getToken, isLoaded, isSignedIn]);

  async function handleApplyConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!canCustomize) {
      setConfigMsg("Sign in to customize stock and arena configuration.");
      return;
    }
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
      window.dispatchEvent(new Event("racecart:orders-updated"));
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
            disabled={!canCustomize}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setStock(e.target.value)}
            className="w-24 border border-zinc-900 bg-white px-2 py-1 disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span>Price (₹)</span>
          <input
            type="text"
            inputMode="decimal"
            value={price}
            disabled={!canCustomize}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setPrice(e.target.value)}
            className="w-28 border border-zinc-900 bg-white px-2 py-1 disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed"
          />
        </label>

        <label className="flex flex-col gap-1">
          <span>Virtual Users</span>
          <input
            type="text"
            inputMode="numeric"
            value={virtualUsers}
            disabled={!canCustomize}
            onFocus={(e) => e.target.select()}
            onChange={(e) => setVirtualUsers(e.target.value)}
            className="w-24 border border-zinc-900 bg-white px-2 py-1 disabled:bg-zinc-100 disabled:text-zinc-500 disabled:cursor-not-allowed"
          />
        </label>

        <button
          type="submit"
          disabled={!canCustomize || isSaving || isRunning}
          className="border border-zinc-900 bg-zinc-900 text-white px-3 py-1.5 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isSaving ? "Applying..." : "Apply Config"}
        </button>

        {!canCustomize && isLoaded && (
          <span className="text-xs text-zinc-600">
            Guest demo uses defaults (10 stock, ₹100, 10 bots).{" "}
            <Link href="/sign-in" className="underline font-bold text-zinc-900">
              Sign in
            </Link>{" "}
            to customize stock &amp; stress-test config.
          </span>
        )}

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