"use client";

import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { MessageLoading } from "@/components/ui/message-loading";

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
    } catch (err: unknown) {
      console.error("Error:", err);
      const message =
        err instanceof Error ? err.message : "Something went wrong";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 backdrop-blur-md p-6 shadow-[0_3px_0_#E6E1D6]">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-base font-semibold text-[#231f1d]">
            AI Triage &amp; Refund Copilot
          </h2>
          <p className="text-xs text-[#6F6860] mt-0.5">
            Inspect recent orders or issue guarded refunds via Gemini + Redis
            semantic cache.
          </p>
        </div>
        {isLoaded && !isSignedIn && (
          <span className="text-xs text-[#6F6860]">
            <Link
              href="/sign-in"
              className="font-semibold text-[#1E7BB8] underline"
            >
              Sign in
            </Link>{" "}
            to run AI Triage
          </span>
        )}
      </div>

      <form
        onSubmit={handleAsk}
        className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-3 items-center"
      >
        <input
          type="text"
          placeholder='Try: "Check my recent orders" or "Refund order 193"'
          value={prompt}
          disabled={!isLoaded || !isSignedIn}
          onChange={(e) => setPrompt(e.target.value)}
          className="h-10 w-full rounded-xl border border-[#DFDBD2] bg-white px-3.5 text-xs text-[#231f1d] focus:border-[#3194d6] focus:outline-none disabled:bg-[#F3EFE6] disabled:text-[#8B8379] disabled:cursor-not-allowed"
        />

        <LiquidButton
          type="submit"
          variant="primary"
          loading={loading}
          disabled={!isLoaded || !isSignedIn}
        >
          Execute Triage
        </LiquidButton>
      </form>

      {loading && (
        <div className="mt-4 inline-flex items-center gap-2.5 rounded-2xl border border-[#96d5fc]/60 bg-white/50 backdrop-blur-md px-4 py-2.5 text-xs text-[#1e5a85] shadow-sm">
          <MessageLoading size={20} className="text-[#2179b5]" />
          <span>Running triage agent...</span>
        </div>
      )}

      {error && (
        <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-700 font-medium">
          ERROR: {error}
        </div>
      )}

      {result && !loading && (
        <div className="mt-4 border-t border-[#ECE7DD] pt-4 text-xs space-y-2.5">
          <div className="flex flex-wrap gap-2.5 font-mono">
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
