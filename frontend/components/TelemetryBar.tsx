"use client"

import { useState } from "react"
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
            await fetch("http://localhost:3000/api/telemetry/reset",
                {method: "POST"}
            )
        }catch(error:any){
            console.error("Got an error", error)
        }finally{
            setIsResetting(false);
        }
    }

//    return (
//   <header className="border-b border-zinc-900 bg-[#F8F7F4] p-4 font-mono text-zinc-900">
//     <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4">
//       <div className="flex items-center gap-3">
        // <span
//           className={`h-3 w-3 rounded-full ${
//             isConnected ? "bg-emerald-600" : "bg-red-600"
//           }`}
//         />
//         <span className="font-bold tracking-tight">
//           LAST-WRITE // TELEMETRY
//         </span>
//       </div>

//       <div className="grid grid-cols-2 gap-6 text-sm sm:grid-cols-4">
//         <div>
//           <span className="text-xs text-zinc-500 block">STOCK</span>
//           <span
//             className={`text-lg font-bold ${
//               (data?.stock ?? 0) < 0 ? "text-red-600" : "text-zinc-900"
//             }`}
//           >
//             {data?.stock ?? "--"}
//           </span>
//         </div>

//         <div>
//           <span className="text-xs text-zinc-500 block">WALLET (USER 2099)</span>
//           <span className="text-lg font-bold">
//             ₹{data?.walletBalance ?? "--"}
//           </span>
//         </div>

//         <div>
//           <span className="text-xs text-zinc-500 block">ORDERS</span>
//           <span className="text-lg font-bold">
//             {data?.ordersCreated ?? "--"}
//           </span>
//         </div>

//         <div>
//           <span className="text-xs text-zinc-500 block">BULLMQ (OK / DLQ)</span>
//           <span className="text-lg font-bold">
//             {data?.queue.completed ?? 0} /{" "}
//             <span className={(data?.queue.failed ?? 0) > 0 ? "text-red-600" : ""}>
//               {data?.queue.failed ?? 0}
//             </span>
//           </span>
//         </div>
//       </div>

//       <button
//         onClick={handleReset}
//         disabled={isResetting}
//         className="border border-zinc-900 bg-zinc-900 px-4 py-2 text-xs font-bold text-white hover:bg-zinc-800 disabled:opacity-50 cursor-pointer"
//       >
//         {isResetting ? "RESETTING..." : "RESET ARENA"}
//       </button>
//     </div>
//   </header>
// );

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