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
    <div className="border border-zinc-900 p-4 mt-6 font-mono">
      <div className="flex items-center justify-between mb-3">
        <span className="text-xs font-bold">
          {isSignedIn ? "MY ORDERS (SCOPED TO YOUR ARENA)" : "MY ORDERS (GUEST SANDBOX)"}
        </span>
        <button
          onClick={() => fetchOrders()}
          disabled={loading}
          className="border border-zinc-900 bg-zinc-900 text-white px-3 py-1 text-xs cursor-pointer disabled:opacity-50"
        >
          {loading ? "Loading..." : "Refresh"}
        </button>
      </div>

      {error && (
        <div className="mb-2 text-xs text-red-600 font-bold">ERROR: {error}</div>
      )}

      {orders.length === 0 ? (
        <p className="text-xs text-zinc-500">
          No orders yet. Fire an Atomic Burst above, then click Refresh.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-zinc-900 text-zinc-600">
                <th className="py-1.5 pr-4">ORDER ID</th>
                <th className="py-1.5 pr-4">QTY</th>
                <th className="py-1.5 pr-4">AMOUNT</th>
                <th className="py-1.5 pr-4">STATUS</th>
                <th className="py-1.5">CREATED</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((order) => (
                <tr key={order.id} className="border-b border-zinc-200">
                  <td className="py-1.5 pr-4 font-bold">#{order.id}</td>
                  <td className="py-1.5 pr-4">{order.quantity}</td>
                  <td className="py-1.5 pr-4">
                    ₹{(order.totalAmount / 100).toFixed(2)}
                  </td>
                  <td className="py-1.5 pr-4">
                    <span
                      className={`px-1.5 py-0.5 font-bold ${
                        order.status === "COMPLETED"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {order.status}
                    </span>
                  </td>
                  <td className="py-1.5 text-zinc-500">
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
          className="mt-3 border border-zinc-900 px-3 py-1 text-xs cursor-pointer disabled:opacity-50"
        >
          {loading ? "Loading..." : "Load More"}
        </button>
      )}
    </div>
  );
}