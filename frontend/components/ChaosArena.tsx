"use client"
import { useState } from "react"
import { API_BASE } from "@/config/api";

export function ChaosArena(){
    const [logs,setLogs] = useState<string[]>([]);
    const [isRunning, setIsRunning] = useState<boolean>(false);

    async function runBurst(mode:"NAIVE" | "ATOMIC" | "REPLAY"){
        setIsRunning(true);
        setLogs([]);

        const count = mode === "REPLAY" ? 5 : 10;
        const url = 
            mode === "NAIVE"
                ? `${API_BASE}/api/checkout/naive`
                : `${API_BASE}/api/checkout/atomic`;
        const sharedKey = crypto.randomUUID();

        try{
            const requests = Array.from({length:count}).map(async(_,i) =>{
                const key = mode === "REPLAY" ? sharedKey : crypto.randomUUID();
                const res = await fetch(url,{
                    method:"POST",
                    headers:{
                        "Content-Type":"application/json",
                        "Idempotency-Key":key,
                    },
                    body:JSON.stringify({
                        userId:2099,
                        productId:"test-product-id",
                        quantity:1,
                    }),
                });

                const data = await res.json();
                const cacheHeader = res.headers.get("x-cache-lookup") ?? "MISS";
                return `[#${i+1}] ${mode} -> HTTP ${res.status} (Cache: ${cacheHeader}) | ${JSON.stringify(data)}`
            });
            const results = await Promise.all(requests);
            setLogs(results);
        }catch(error:any){
            console.log("Error",error);
        }finally{
            setIsRunning(false);
        }
    }

    return (
        <div className="p-4 border border-zinc-900 font-mono">
            <div className="flex gap-3 mb-4">
                <button 
                    className="border bg-black text-white px-3 py-1"
                    onClick={() => runBurst("NAIVE")} disabled={isRunning}>
                    10x Naive Burst
                </button>

                <button 
                    className="border bg-black text-white px-3 py-1"
                    onClick={() => runBurst("ATOMIC")} disabled={isRunning}>
                    10x Atomic Burst
                </button>

                <button 
                    className="border bg-black text-white px-3 py-1"
                    onClick={() => runBurst("REPLAY")} disabled={isRunning}>
                    5x Idempotency Replay
                </button>
            </div>
            <div className="bg-zinc-900 text-emerald-400 p-4 text-xs space-y-1">
  {logs.length === 0 ? (
    <p>Click a burst button above to stress-test the backend...</p>
  ) : (
    logs.map((log, index) => <div key={index}>{log}</div>)
  )}
</div>
        </div>
    )
}