"use client"
import { useEffect, useState } from "react";
import { API_BASE } from "@/config/api";


export interface TelemetryData {
    stock:number,
    walletBalance:number,
    ordersCreated:number,
    queue:{waiting:number;
        active:number,
        completed:number,
        failed:number
    }
}

export function useTelemetry(){
    const [data, setData] = useState<TelemetryData | null>(null);
    const [isConnected, setIsConnected ] = useState<boolean>(false);

    useEffect(()=>{
        const eventSource = new EventSource(`${API_BASE}/api/telemetry/stream`);
        eventSource.onopen = () => (setIsConnected(true));
        eventSource.onmessage = (event) => (setData(JSON.parse(event.data)));
        eventSource.onerror = () => (setIsConnected(false));

        return ()=>eventSource.close();
    },[]);

    return {data,isConnected};
}