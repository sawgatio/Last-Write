"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";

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
      } catch (err: any) {
        setError(err.message || "Failed to load orders");
      } finally {
        setLoading(false);
      }
    },
    [getToken, isLoaded, isSignedIn]
  );

  useEffect(() => {
    fetchOrders();
  }, [fetchOrders]);

  useEffect(() => {
    const onOrdersUpdated = () => {
      fetchOrders();
    };
    window.addEventListener("racecart:orders-updated", onOrdersUpdated);
    return () => window.removeEventListener("racecart:orders-updated", onOrdersUpdated);
  }, [fetchOrders]);

  return (
    <section className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/95 p-6 shadow-[0_3px_0_#E6E1D6]">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-base font-semibold text-[#231f1d]">
          {isSignedIn ? "My Orders" : "Guest Sandbox Orders"}
        </h2>
        <button
          onClick={() => fetchOrders()}
          disabled={loading}
          className="btn-cream rounded-xl px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mb-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
          ERROR: {error}
        </div>
      )}

      {orders.length === 0 ? (
        <p className="text-xs text-[#6F6860]">
          No orders yet. Fire a Naive or Atomic burst above to inspect transactions.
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
                <th className="py-2">CREATED</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-[#EFEBE2] last:border-0">
                  <td className="py-2.5 pr-4 font-bold text-[#231f1d]">#{order.id}</td>
                  <td className="py-2.5 pr-4">{order.quantity}</td>
                  <td className="py-2.5 pr-4">
                    ₹{(order.totalAmount / 100).toFixed(2)}
                  </td>
                  <td className="py-2.5 pr-4">
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        order.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-rose-100 text-rose-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-[#6F6860]">
                    {new Date(order.createdAt).toLocaleTimeString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {nextCursor && (
        <button
          onClick={() => fetchOrders(nextCursor)}
          disabled={loading}
          className="btn-cream mt-4 rounded-xl px-4 py-1.5 font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50"
        >
          {loading ? "Loading..." : "Load More"}
        </button>
      )}
    </section>
  );
}