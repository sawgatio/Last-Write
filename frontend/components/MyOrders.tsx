"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { MessageLoading } from "@/components/ui/message-loading";

interface OrderItem {
  id: number;
  productId: string;
  quantity: number;
  totalAmount: number;
  status: string;
  createdAt: string;
}

export function MyOrders() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [orders, setOrders] = useState<OrderItem[]>([]);
  const [nextCursor, setNextCursor] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const fetchOrders = useCallback(
    async (cursor?: number) => {
      if (!isLoaded) return;
      setLoading(true);
      setError(null);
      try {
        const query = cursor ? `?cursor=${cursor}&limit=10` : "?limit=10";
        const res = await authFetch(`/api/orders/me${query}`, getToken);
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load orders");

        const items: OrderItem[] = json.data?.items ?? [];
        setOrders((prev) => (cursor ? [...prev, ...items] : items));
        setNextCursor(json.data?.nextCursor ?? null);
      } catch (err: unknown) {
        const message =
          err instanceof Error ? err.message : "Failed to load orders";
        setError(message);
      } finally {
        setLoading(false);
      }
    },
    [getToken, isLoaded]
  );

  useEffect(() => {
    if (!isLoaded) return;
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void fetchOrders();
    });
    return () => {
      cancelled = true;
    };
  }, [fetchOrders, isLoaded, isSignedIn]);

  useEffect(() => {
    const onOrdersUpdated = () => {
      void fetchOrders();
    };
    window.addEventListener("racecart:orders-updated", onOrdersUpdated);
    return () =>
      window.removeEventListener("racecart:orders-updated", onOrdersUpdated);
  }, [fetchOrders]);

  function handleRefundInAi(orderId: number) {
    window.dispatchEvent(
      new CustomEvent("racecart:prefill-copilot", {
        detail: { prompt: `Refund order ${orderId}` },
      })
    );
  }

  return (
    <section className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 backdrop-blur-md p-6 shadow-[0_3px_0_#E6E1D6]">
      <div className="flex items-center justify-between gap-3 mb-4">
        <div>
          <h2 className="text-base font-semibold text-[#231f1d]">
            {isSignedIn ? "My Orders" : "Guest Sandbox Orders"}
          </h2>
          <p className="text-xs text-[#6F6860] mt-0.5">
            {isSignedIn
              ? "Preserved order receipts for audit & AI refunds."
              : "Live receipts from your guest stress-test bursts."}
          </p>
        </div>
        <LiquidButton
          variant="cream"
          size="sm"
          loading={loading}
          onClick={() => fetchOrders()}
        >
          Refresh
        </LiquidButton>
      </div>

      {error && (
        <div className="mb-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-700 font-medium">
          ERROR: {error}
        </div>
      )}

      {loading && orders.length === 0 ? (
        <div className="inline-flex items-center gap-2 rounded-xl border border-[#DFDBD2]/80 bg-white/45 backdrop-blur-md px-3.5 py-2 text-xs text-[#4A443F]">
          <MessageLoading size={18} className="text-[#2179b5]" />
          <span>Loading orders...</span>
        </div>
      ) : orders.length === 0 ? (
        <p className="text-xs text-[#6F6860]">
          No orders yet. Fire a Naive or Atomic burst above to inspect
          transactions.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left font-mono text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E5E0D5] text-[#6F6860]">
                <th className="py-2 pr-4">ORDER ID</th>
                <th className="py-2 pr-4">QTY</th>
                <th className="py-2 pr-4">AMOUNT</th>
                <th className="py-2 pr-4">STATUS</th>
                <th className="py-2 pr-4">CREATED</th>
                {isSignedIn && <th className="py-2 text-right">ACTION</th>}
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr
                  key={order.id}
                  className="border-b border-[#EFEBE2] last:border-0"
                >
                  <td className="py-2.5 pr-4 font-bold text-[#231f1d]">
                    #{order.id}
                  </td>
                  <td className="py-2.5 pr-4">{order.quantity}</td>
                  <td className="py-2.5 pr-4">
                    ₹{(order.totalAmount / 100).toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        order.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : order.status === "CANCELLED"
                            ? "bg-sky-100 text-sky-800"
                            : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {order.status === "CANCELLED" ? "REFUNDED" : order.status}
                    </span>
                  </td>
                  <td className="py-2.5 pr-4 text-[#6F6860]">
                    {new Date(order.createdAt).toLocaleTimeString()}
                  </td>
                  {isSignedIn && (
                    <td className="py-2.5 text-right">
                      {order.status === "COMPLETED" ? (
                        <LiquidButton
                          variant="soft"
                          size="sm"
                          onClick={() => handleRefundInAi(order.id)}
                        >
                          Refund
                        </LiquidButton>
                      ) : (
                        <span className="text-[11px] text-[#8B8379]">—</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {nextCursor && (
        <div className="mt-4">
          <LiquidButton
            variant="cream"
            size="sm"
            loading={loading}
            onClick={() => fetchOrders(nextCursor)}
          >
            Load More
          </LiquidButton>
        </div>
      )}
    </section>
  );
}
