"use client"
import { useState } from "react"
import { API_BASE } from "@/config/api";

export interface CopilotResponse  {
    reply: string,
    cacheHit: boolean,
    toolCalled?: string | null,
    toolResult?: unknown 
}


export default function CopilotChat(){
    const [prompt,setPrompt] = useState<string>("");
    const [loading,setLoading] = useState<boolean>(false);
    const [result,setResult] = useState<CopilotResponse | null>(null);
    const [error,setError] = useState<string|null>(null);

    async function handleAsk(e:React.SubmitEvent){
        try{
            e.preventDefault();
            if(!prompt.trim() || loading) return;
            setLoading(true);
            setError(null);
    
            const res = await fetch(`${API_BASE}/api/ai/chat`,{method:"POST",
                headers:{"Content-Type":"application/json"},body:JSON.stringify({prompt,userId:2099})
            });
    
            const data = await res.json();
            if(!res.ok){
                throw new Error(data.error || "Failed to execute triage");
            };
            setResult(data);
        }catch(error:any){
            console.error("Error:", error);
            setError(error.message || "Something went wrong")
            
        }finally{
            setLoading(false);
        }

    }

    return (
        <div className="border border-zinc-900 p-4 mt-6 font-mono">
            <div className="text-xs font-bold mb-2">
                AGENTIC TRIAGE & REFUND COPILOT (USER 2099)
            </div>
            <form onSubmit={handleAsk} className="flex gap-2">
                <input type="text" 
                    placeholder='Try: "Check my recent orders" or "Refund order 193"'
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    className="flex-1 border border-zinc-900 bg-white px-3 py-2 text-xs"
                />

                <button type="submit" 
                    disabled={loading}
                    className="border border-zinc-900 bg-zinc-900 text-white px-4 py-2 text-xs cursor-pointer disabled:opacity-50"> 
                    {loading?"Running Agent..." : "Execute Triage"}
                </button>
            </form>

            {error && (
                <div className="mt-3 text-xs text-red-600 font-bold">
                    ERROR: {error}
                </div>
            )}
            {result && (
        <div className="mt-4 border-t border-zinc-300 pt-3 text-xs space-y-2">
          <div className="flex gap-3">
            <span
              className={`px-2 py-0.5 font-bold text-white ${ result.cacheHit ? "bg-emerald-600" : "bg-zinc-800" }`} > {result.cacheHit ? "CACHE: HIT ($0)" : "CACHE: MISS (LLM)"} </span>  <span className={`px-2 py-0.5 font-bold ${
                result.toolCalled
                  ? "bg-amber-400 text-zinc-900"
                  : "bg-zinc-200 text-zinc-700"
              }`}
            >
              TOOL: {result.toolCalled ?? "NONE"}
            </span>
          </div>

          <pre className="whitespace-pre-wrap bg-zinc-900 text-zinc-100 p-3 text-xs">
            {result.reply}
          </pre>
        </div>
      )}
        </div>
    )
}