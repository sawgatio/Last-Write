"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch, getOrCreateGuestId } from "@/config/api";

export interface TelemetryData {
  stock: number;
  pricePaisa?: number;
  virtualUsers?: number;
  walletBalance: number;
  ordersCreated: number;
  queue: {
    waiting: number;
    active: number;
    completed: number;
    failed: number;
  };
}

export function useTelemetry() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [data, setData] = useState<TelemetryData | null>(null);
  const [isConnected, setIsConnected] = useState<boolean>(false);
  const isConnectedRef = useRef<boolean>(false);

  const fetchSnapshot = useCallback(async () => {
    if (!isLoaded) return;
    try {
      const res = await authFetch("/api/telemetry", getToken);
      if (!res.ok) return;
      const json = await res.json();
      if (json?.data) {
        setData(json.data);
      }
    } catch {
      // Ignore transient network errors; retry handles recovery
    }
  }, [getToken, isLoaded]);

  useEffect(() => {
    if (!isLoaded) return;

    let cancelled = false;
    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connectSse = () => {
      if (cancelled) return;
      if (eventSource) {
        eventSource.close();
        eventSource = null;
      }

      const streamUrl = isSignedIn
        ? "/api/telemetry/stream"
        : `/api/telemetry/stream?guestId=${encodeURIComponent(getOrCreateGuestId())}`;

      const es = new EventSource(streamUrl);
      eventSource = es;

      es.onopen = () => {
        if (cancelled) return;
        isConnectedRef.current = true;
        setIsConnected(true);
      };

      es.onmessage = (event) => {
        if (cancelled) return;
        isConnectedRef.current = true;
        setIsConnected(true);
        setData(JSON.parse(event.data));
      };

      es.onerror = () => {
        if (cancelled) return;
        isConnectedRef.current = false;
        setIsConnected(false);
        es.close();
        eventSource = null;
        if (reconnectTimer) clearTimeout(reconnectTimer);
        reconnectTimer = setTimeout(connectSse, 2000);
      };
    };

    queueMicrotask(() => {
      if (!cancelled) void fetchSnapshot();
    });
    connectSse();

    const fallbackPoll = setInterval(() => {
      if (!isConnectedRef.current) {
        void fetchSnapshot();
      }
    }, 2000);

    const onRefresh = () => {
      void fetchSnapshot();
    };
    window.addEventListener("racecart:telemetry-refresh", onRefresh);
    window.addEventListener("racecart:arena-reset", onRefresh);

    return () => {
      cancelled = true;
      isConnectedRef.current = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(fallbackPoll);
      window.removeEventListener("racecart:telemetry-refresh", onRefresh);
      window.removeEventListener("racecart:arena-reset", onRefresh);
      if (eventSource) eventSource.close();
    };
  }, [fetchSnapshot, isLoaded, isSignedIn]);

  return { data, isConnected };
}
