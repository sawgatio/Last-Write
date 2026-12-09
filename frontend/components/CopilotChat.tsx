"use client";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";

export interface CopilotResponse {
  reply: string;
  cacheHit: boolean;
  toolCalled?: string | null;
  toolResult?: unknown;
}

export default function CopilotChat() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [prompt, setPrompt] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<CopilotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAsk(e: React.FormEvent) {
    try {
      e.preventDefault();
      if (!isSignedIn || !prompt.trim() || loading) return;
      setLoading(true);
      setError(null);

      const res = await authFetch("/api/ai/chat", getToken, {
        method: "POST",
        body: JSON.stringify({ prompt }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute triage");
      }
      setResult(data);
    } catch (error: any) {
      console.error("Error:", error);
      setError(error.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/95 p-6 shadow-[0_3px_0_#E6E1D6]">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-base font-semibold text-[#231f1d]">
          AI Triage &amp; Refund Copilot
        </h2>
        {isLoaded && !isSignedIn && (
          <span className="text-xs text-[#6F6860]">
            <Link href="/sign-in" className="font-semibold text-[#1E7BB8] underline">
              Sign in
            </Link>{" "}
            to run AI Triage
          </span>
        )}
      </div>
      <form onSubmit={handleAsk} className="flex flex-wrap sm:flex-nowrap gap-3">
        <input
          type="text"
          placeholder='Try: "Check my recent orders" or "Refund order 193"'
          value={prompt}
          disabled={!isLoaded || !isSignedIn}
          onChange={(e) => setPrompt(e.target.value)}
          className="flex-1 rounded-xl border border-[#DFDBD2] bg-white px-3.5 py-2.5 text-xs text-[#231f1d] focus:border-[#3194d6] focus:outline-none disabled:bg-[#F3EFE6] disabled:text-[#8B8379] disabled:cursor-not-allowed"
        />

        <button
          type="submit"
          disabled={!isLoaded || !isSignedIn || loading}
          className="btn-blue-primary rounded-xl px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {loading ? "Running..." : "Execute Triage"}
        </button>
      </form>

      {error && (
        <div className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 font-medium">
          ERROR: {error}
        </div>
      )}

      {result && (
        <div className="mt-4 border-t border-[#ECE7DD] pt-4 text-xs space-y-2.5">
          <div className="flex gap-2.5 font-mono">
            <span
              className={`rounded-md px-2.5 py-1 font-semibold text-white ${
                result.cacheHit ? "bg-emerald-600" : "bg-[#255780]"
              }`}
            >
              {result.cacheHit ? "CACHE: HIT ($0)" : "CACHE: MISS (LLM)"}
            </span>
            <span
              className={`rounded-md px-2.5 py-1 font-semibold ${
                result.toolCalled
                  ? "bg-amber-200 text-zinc-900"
                  : "bg-[#EFEBE2] text-[#4A443F]"
              }`}
            >
              TOOL: {result.toolCalled ?? "NONE"}
            </span>
          </div>

          <pre className="whitespace-pre-wrap rounded-xl border border-[#2C2724] bg-[#1C1917] text-zinc-100 p-4 font-mono text-xs">
            {result.reply}
          </pre>
        </div>
      )}
    </section>
  );
}