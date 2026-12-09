"use client"
import { useEffect, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { getOrCreateGuestId } from "@/config/api";

export interface TelemetryData {
    stock:number,
    pricePaisa?:number,
    virtualUsers?:number,
    walletBalance:number,
    ordersCreated:number,
    queue:{waiting:number;
        active:number,
        completed:number,
        failed:number
    }
}
export function useTelemetry(){
    const { isLoaded, isSignedIn } = useAuth();
    const [data, setData] = useState<TelemetryData | null>(null);
    const [isConnected, setIsConnected ] = useState<boolean>(false);

    useEffect(()=>{
        if (!isLoaded) return;

        const streamUrl = isSignedIn
            ? "/api/telemetry/stream"
            : `/api/telemetry/stream?guestId=${encodeURIComponent(getOrCreateGuestId())}`;

        const eventSource = new EventSource(streamUrl);
        eventSource.onopen = () => (setIsConnected(true));
        eventSource.onmessage = (event) => (setData(JSON.parse(event.data)));
        eventSource.onerror = () => (setIsConnected(false));

        return ()=>eventSource.close();
    },[isLoaded, isSignedIn]);

    return {data,isConnected};
}