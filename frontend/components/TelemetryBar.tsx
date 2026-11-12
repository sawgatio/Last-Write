"use client"

import { useState } from "react"
import { API_BASE } from "@/config/api";
import type {TelemetryData} from "../hooks/useTelemetry"

interface TelemetryBarProps {
    data: TelemetryData | null;
    isConnected:boolean;
}

export function TelemetryBar({data,isConnected}:TelemetryBarProps){
    const [isResetting, setIsResetting] = useState<boolean>(false);

    async function handleReset(){
        setIsResetting(true);
        try{
            await fetch(`${API_BASE}/api/telemetry/reset`,
                {method: "POST"}
            )
        }catch(error:any){
            console.error("Got an error", error)
        }finally{
            setIsResetting(false);
        }
    }

    return (
        <div className="flex items-center justify-between border-b p-4 font-mono">
            <span className={`h-3 w-3 rounded-full ${
            isConnected ? "bg-emerald-600" : "bg-red-600"
          }`}/>

          <span className={(data?.stock ?? 0) < 0 ? "text-red-600 font-bold": ""}>Stock: {data?.stock ?? "--"}</span>
          <span>Wallet:₹{data?.walletBalance ?? "--"}</span>
          <span>Orders:{data?.ordersCreated ?? "--"}</span>
          <span>Queue OK: {data?.queue.completed ?? 0} | Failed:{data?.queue.failed ?? 0}</span>

          <button 
                onClick={handleReset} 
                disabled={isResetting}
                className="border bg-black text-white px-3 py-1"
            >{isResetting ? "Resetting..." : "Reset Arena"}</button>
        </div>

    );
}