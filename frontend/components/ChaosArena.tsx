"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { MessageLoading } from "@/components/ui/message-loading";

const DEFAULT_STOCK = "5";
const DEFAULT_PRICE = "100";
const DEFAULT_VIRTUAL_USERS = "10";

export function ChaosArena() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [logs, setLogs] = useState<string[]>([]);
  const [activeBurst, setActiveBurst] = useState<
    "NAIVE" | "ATOMIC" | "REPLAY" | null
  >(null);

  const [stock, setStock] = useState<string>(DEFAULT_STOCK);
  const [price, setPrice] = useState<string>(DEFAULT_PRICE);
  const [virtualUsers, setVirtualUsers] = useState<string>(
    DEFAULT_VIRTUAL_USERS
  );
  const [configMsg, setConfigMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isResettingDemo, setIsResettingDemo] = useState<boolean>(false);

  const canCustomize = Boolean(isLoaded && isSignedIn);
  const isRunning = activeBurst !== null;

  useEffect(() => {
    if (!isLoaded) return;
    if (!isSignedIn) {
      queueMicrotask(() => {
        setStock(DEFAULT_STOCK);
        setPrice(DEFAULT_PRICE);
        setVirtualUsers(DEFAULT_VIRTUAL_USERS);
        setConfigMsg(null);
      });
      return;
    }

    let cancelled = false;
    authFetch("/api/arena", getToken)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const arena = json?.data;
        if (arena) {
          setStock(String(arena.stock));
          setPrice(String(arena.pricePaisa / 100));
          setVirtualUsers(String(arena.virtualUsers));
        }
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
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
        `Applied: ${stock} stock • ₹${price} • ${virtualUsers} bots`
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to update config";
      setConfigMsg(`ERROR: ${message}`);
    } finally {
      setIsSaving(false);
    }
  }

  async function handleResetDefaults() {
    setIsResettingDemo(true);
    setConfigMsg(null);
    try {
      const res = await authFetch("/api/arena/reset-demo", getToken, {
        method: "POST",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to reset arena");
      setStock(DEFAULT_STOCK);
      setPrice(DEFAULT_PRICE);
      setVirtualUsers(DEFAULT_VIRTUAL_USERS);
      setLogs([]);
      setConfigMsg(
        "Reset to defaults: 5 stock • ₹100 • 10 bots (₹1,000 wallet)"
      );
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to reset arena";
      setConfigMsg(`ERROR: ${message}`);
    } finally {
      setIsResettingDemo(false);
    }
  }

  async function runBurst(mode: "NAIVE" | "ATOMIC" | "REPLAY") {
    setActiveBurst(mode);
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
    } catch (error: unknown) {
      console.error("Burst error:", error);
    } finally {
      setActiveBurst(null);
    }
  }

  const displayUsers = Math.max(1, Number(virtualUsers) || 1);

  return (
    <section className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 backdrop-blur-md p-6 shadow-[0_3px_0_#E6E1D6] space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#231f1d]">
            Stress Test Controls
          </h2>
          <p className="text-xs text-[#6F6860] mt-0.5">
            {canCustomize
              ? "Customize stock, unit price, and concurrent bots, then launch a burst."
              : "Guest mode uses defaults (5 stock, ₹100 each, 10 buyers = ₹1,000) so bursts demonstrate contention."}
          </p>
        </div>

        <LiquidButton
          variant="cream"
          size="sm"
          loading={isResettingDemo}
          disabled={isRunning}
          onClick={handleResetDefaults}
        >
          Reset Defaults
        </LiquidButton>
      </div>

      {/* Aligned Arena Config Grid */}
      <form
        onSubmit={handleApplyConfig}
        className="border-y border-[#ECE7DD] py-4 space-y-3"
      >
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_1fr_auto] gap-3 items-end">
          <label className="flex flex-col gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            <span>Stock</span>
            <input
              type="text"
              inputMode="numeric"
              value={stock}
              disabled={!canCustomize}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setStock(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#DFDBD2] bg-white px-3 text-sm font-medium text-[#231f1d] focus:border-[#3194d6] focus:outline-none disabled:bg-[#F3EFE6] disabled:text-[#8B8379] disabled:cursor-not-allowed"
            />
          </label>

          <label className="flex flex-col gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            <span>Price (₹)</span>
            <input
              type="text"
              inputMode="decimal"
              value={price}
              disabled={!canCustomize}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setPrice(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#DFDBD2] bg-white px-3 text-sm font-medium text-[#231f1d] focus:border-[#3194d6] focus:outline-none disabled:bg-[#F3EFE6] disabled:text-[#8B8379] disabled:cursor-not-allowed"
            />
          </label>

          <label className="flex flex-col gap-1.5 font-mono text-[11px] uppercase tracking-wider text-[#6F6860]">
            <span>Virtual Users</span>
            <input
              type="text"
              inputMode="numeric"
              value={virtualUsers}
              disabled={!canCustomize}
              onFocus={(e) => e.target.select()}
              onChange={(e) => setVirtualUsers(e.target.value)}
              className="h-10 w-full rounded-xl border border-[#DFDBD2] bg-white px-3 text-sm font-medium text-[#231f1d] focus:border-[#3194d6] focus:outline-none disabled:bg-[#F3EFE6] disabled:text-[#8B8379] disabled:cursor-not-allowed"
            />
          </label>

          <LiquidButton
            type="submit"
            variant="primary"
            loading={isSaving}
            disabled={!canCustomize || isRunning}
          >
            Apply Config
          </LiquidButton>
        </div>

        {!canCustomize && isLoaded && (
          <p className="text-xs text-[#6F6860]">
            <Link
              href="/sign-in"
              className="font-semibold text-[#1E7BB8] underline"
            >
              Sign in
            </Link>{" "}
            to add stocks &amp; unlock custom stress-test config.
          </p>
        )}

        {configMsg && (
          <p className="text-xs font-medium text-[#1E7BB8]">{configMsg}</p>
        )}
      </form>

      {/* Liquid Glass Chaos Trigger Buttons */}
      <div className="flex flex-wrap items-center gap-3">
        <LiquidButton
          variant="deep"
          loading={activeBurst === "NAIVE"}
          disabled={isRunning}
          onClick={() => runBurst("NAIVE")}
        >
          {displayUsers}x Naive Burst
        </LiquidButton>

        <LiquidButton
          variant="primary"
          loading={activeBurst === "ATOMIC"}
          disabled={isRunning}
          onClick={() => runBurst("ATOMIC")}
        >
          {displayUsers}x Atomic Burst
        </LiquidButton>

        <LiquidButton
          variant="soft"
          loading={activeBurst === "REPLAY"}
          disabled={isRunning}
          onClick={() => runBurst("REPLAY")}
        >
          5x Idempotency Replay
        </LiquidButton>
      </div>

      {/* Terminal Output */}
      <div className="relative rounded-xl border border-[#2C2724] bg-[#1C1917] text-emerald-400 p-4 font-mono text-xs space-y-1.5 min-h-[112px] max-h-64 overflow-y-auto">
        {isRunning ? (
          <div className="flex items-center gap-2.5 rounded-xl border border-white/15 bg-white/10 backdrop-blur-md px-3.5 py-2 text-sky-200 w-fit">
            <MessageLoading size={18} className="text-sky-300" />
            <span>
              Executing {activeBurst === "REPLAY" ? "5x IDEMPOTENCY REPLAY" : `${displayUsers}x ${activeBurst} BURST`}...
            </span>
          </div>
        ) : logs.length === 0 ? (
          <p className="text-zinc-400">
            Click a burst button above to stress-test the backend...
          </p>
        ) : (
          logs.map((log, index) => <div key={index}>{log}</div>)
        )}
      </div>
    </section>
  );
}
