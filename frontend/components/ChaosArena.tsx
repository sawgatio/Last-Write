"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { MessageLoading } from "@/components/ui/message-loading";
import { CommentThread, ThreadReplyCard } from "@/components/ui/comment-reply";

const DEFAULT_STOCK = "5";
const DEFAULT_PRICE = "100";
const DEFAULT_VIRTUAL_USERS = "10";

interface BurstItem {
  index: number;
  status: number;
  cacheHeader: string;
  success: boolean;
  orderId?: number;
  error?: string;
}

interface BurstRun {
  mode: "NAIVE" | "ATOMIC" | "REPLAY";
  count: number;
  timestamp: string;
  items: BurstItem[];
}

function BurstLogo({ mode }: { mode: BurstRun["mode"] }) {
  if (mode === "ATOMIC") {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M12 2L4 6v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V6l-8-4z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    );
  }
  if (mode === "REPLAY") {
    return (
      <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
        <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
        <path d="M3 3v5h5" />
      </svg>
    );
  }
  return (
    <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
      <path d="M13 2L3 14h9l-1 8 10-12h-9l1-8z" />
    </svg>
  );
}

export function ChaosArena() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [burstRun, setBurstRun] = useState<BurstRun | null>(null);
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

  useEffect(() => {
    const onArenaReset = () => {
      setStock(DEFAULT_STOCK);
      setPrice(DEFAULT_PRICE);
      setVirtualUsers(DEFAULT_VIRTUAL_USERS);
      setBurstRun(null);
      setConfigMsg(null);
    };
    window.addEventListener("racecart:arena-reset", onArenaReset);
    return () => window.removeEventListener("racecart:arena-reset", onArenaReset);
  }, []);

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
      window.dispatchEvent(new Event("racecart:telemetry-refresh"));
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
      window.dispatchEvent(new Event("racecart:arena-reset"));
      window.dispatchEvent(new Event("racecart:orders-updated"));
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
    setBurstRun(null);

    const count =
      mode === "REPLAY" ? 5 : Math.max(1, Number(virtualUsers) || 1);
    const path =
      mode === "NAIVE" ? "/api/checkout/naive" : "/api/checkout/atomic";
    const sharedKey = crypto.randomUUID();

    try {
      const requests = Array.from({ length: count }).map(async (_, i): Promise<BurstItem> => {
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
        return {
          index: i + 1,
          status: res.status,
          cacheHeader,
          success: Boolean(res.ok && data?.success),
          orderId: typeof data?.orderId === "number" ? data.orderId : undefined,
          error: typeof data?.error === "string" ? data.error : undefined,
        };
      });

      const items = await Promise.all(requests);
      setBurstRun({
        mode,
        count,
        timestamp: new Date().toLocaleTimeString(),
        items,
      });
      window.dispatchEvent(new Event("racecart:orders-updated"));
      window.dispatchEvent(new Event("racecart:telemetry-refresh"));
    } catch (error: unknown) {
      console.error("Burst error:", error);
    } finally {
      setActiveBurst(null);
    }
  }

  function prefillRefund(orderId: number) {
    window.dispatchEvent(
      new CustomEvent("racecart:prefill-copilot", {
        detail: { prompt: `Refund order ${orderId}` },
      })
    );
  }

  const displayUsers = Math.max(1, Number(virtualUsers) || 1);
  const succeededCount = burstRun?.items.filter((i) => i.success).length ?? 0;
  const failedCount = burstRun ? burstRun.items.length - succeededCount : 0;
  const cacheHitCount =
    burstRun?.items.filter((i) => i.cacheHeader.toUpperCase() === "HIT").length ?? 0;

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
          Reset Arena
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

      {/* Comment-Reply Style Burst Feed (replaces raw black-and-white terminal) */}
      {isRunning ? (
        <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#96d5fc]/70 bg-white/55 backdrop-blur-md px-4 py-3 text-xs text-[#1e5a85] shadow-sm">
          <MessageLoading size={20} className="text-[#2179b5]" />
          <span>
            Dispatching{" "}
            {activeBurst === "REPLAY"
              ? "5x Idempotency Replay"
              : `${displayUsers}x ${activeBurst} Burst`}{" "}
            concurrent requests...
          </span>
        </div>
      ) : !burstRun ? (
        <div className="rounded-2xl border border-dashed border-[#DCD7CC] bg-white/50 px-4 py-4 text-xs text-[#6F6860]">
          Click a burst button above to dispatch concurrent checkout requests and inspect each thread response.
        </div>
      ) : (
        <div className="pt-1">
          <CommentThread
            promptLogo={<BurstLogo mode={burstRun.mode} />}
            promptLabel={`${burstRun.count}x ${burstRun.mode} Burst`}
            promptText={
              burstRun.mode === "ATOMIC"
                ? "Executed row-locked PostgreSQL transaction (SELECT ... FOR UPDATE + SKIP LOCKED) across concurrent buyers."
                : burstRun.mode === "REPLAY"
                  ? "Replayed 5 identical requests sharing the same Idempotency-Key against Redis + Atomic Checkout."
                  : "Fired unlocked read-then-write checkouts simultaneously to expose TOCTOU race conditions."
            }
            promptMeta={
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 font-semibold text-emerald-800">
                  {succeededCount} Succeeded
                </span>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 font-semibold text-rose-700">
                  {failedCount} Rejected
                </span>
                {cacheHitCount > 0 && (
                  <span className="rounded-full bg-[#d8f0ff] px-2.5 py-0.5 font-semibold text-[#143f61]">
                    {cacheHitCount} Cache Hits
                  </span>
                )}
                <span className="text-[#6F6860] ml-1">{burstRun.timestamp}</span>
              </div>
            }
          >
            <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
              {burstRun.items.map((item) => (
                <ThreadReplyCard
                  key={item.index}
                  logo={<span className="font-mono text-[10px] font-bold">#{item.index}</span>}
                  authorLabel={`Worker Request #${item.index}`}
                  accent={item.success ? "emerald" : "rose"}
                  badges={
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                      <span
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          item.success
                            ? "bg-emerald-600 text-white"
                            : "bg-rose-600 text-white"
                        }`}
                      >
                        HTTP {item.status}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 font-semibold ${
                          item.cacheHeader.toUpperCase() === "HIT"
                            ? "bg-[#66c5ff]/40 text-[#0d2a42] border border-[#3194d6]/30"
                            : "bg-[#EFEBE2] text-[#5A534C]"
                        }`}
                      >
                        CACHE: {item.cacheHeader}
                      </span>
                    </div>
                  }
                  actions={
                    item.orderId && canCustomize ? (
                      <LiquidButton
                        variant="soft"
                        size="sm"
                        onClick={() => prefillRefund(item.orderId!)}
                      >
                        Refund Order #{item.orderId}
                      </LiquidButton>
                    ) : undefined
                  }
                >
                  {item.success ? (
                    <p className="font-medium text-emerald-950">
                      Order{" "}
                      <span className="rounded-md bg-emerald-200/70 px-1.5 py-0.5 font-mono font-bold">
                        #{item.orderId}
                      </span>{" "}
                      committed to ledger{" "}
                      {item.cacheHeader.toUpperCase() === "HIT"
                        ? "(replayed safely from Redis idempotency cache)."
                        : "(stock & wallet debited atomically)."}
                    </p>
                  ) : (
                    <p className="font-medium text-rose-900">
                      {item.error || "Checkout rejected"}
                    </p>
                  )}
                </ThreadReplyCard>
              ))}
            </div>
          </CommentThread>
        </div>
      )}
    </section>
  );
}
