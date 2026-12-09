"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "@clerk/nextjs";
import { authFetch } from "@/config/api";
import { LiquidButton } from "@/components/ui/liquid-glass-button";
import { MessageLoading } from "@/components/ui/message-loading";
import { CommentThread, ThreadReplyCard } from "@/components/ui/comment-reply";

interface DiagnoseOrder {
  id: number;
  quantity: number;
  totalAmount: number;
  status: string;
}

interface DiagnoseToolResult {
  stock?: number;
  pricePaisa?: number;
  walletBalancePaisa?: number;
  orders?: DiagnoseOrder[];
}

interface RefundToolResult {
  success?: boolean;
  refundedOrderId?: number;
  amountRefunded?: number;
  newBalance?: number;
  error?: string;
}

export interface CopilotResponse {
  reply: string;
  cacheHit: boolean;
  toolCalled?: string | null;
  toolResult?: DiagnoseToolResult | RefundToolResult | Record<string, unknown>;
  estimatedInputTokens?: number;
}

function AiSparkLogo() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
    >
      <path d="M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z" />
      <path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9L19 15z" />
    </svg>
  );
}

function UserPromptLogo() {
  return (
    <svg
      className="h-3.5 w-3.5"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
    >
      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
    </svg>
  );
}

export default function CopilotChat() {
  const { getToken, isLoaded, isSignedIn } = useAuth();
  const [prompt, setPrompt] = useState<string>("");
  const [submittedPrompt, setSubmittedPrompt] = useState<string | null>(null);
  const [replyTimestamp, setReplyTimestamp] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(false);
  const [result, setResult] = useState<CopilotResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const sectionRef = useRef<HTMLElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    const onArenaReset = () => {
      setPrompt("");
      setSubmittedPrompt(null);
      setResult(null);
      setError(null);
      setReplyTimestamp("");
    };

    const onPrefill = (event: Event) => {
      const custom = event as CustomEvent<{ prompt?: string }>;
      const nextPrompt = custom.detail?.prompt;
      if (nextPrompt) {
        setPrompt(nextPrompt);
        sectionRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        setTimeout(() => inputRef.current?.focus(), 200);
      }
    };

    window.addEventListener("racecart:arena-reset", onArenaReset);
    window.addEventListener("racecart:prefill-copilot", onPrefill);
    return () => {
      window.removeEventListener("racecart:arena-reset", onArenaReset);
      window.removeEventListener("racecart:prefill-copilot", onPrefill);
    };
  }, []);

  async function submitPrompt(textToRun: string) {
    const trimmed = textToRun.trim();
    if (!isSignedIn || !trimmed || loading) return;

    setSubmittedPrompt(trimmed);
    setLoading(true);
    setError(null);

    try {
      const res = await authFetch("/api/ai/chat", getToken, {
        method: "POST",
        body: JSON.stringify({ prompt: trimmed }),
      });

      const data: CopilotResponse & { error?: string } = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to execute triage");
      }
      setResult(data);
      setReplyTimestamp(new Date().toLocaleTimeString());

      if (data.toolCalled === "executeAtomicRefund") {
        window.dispatchEvent(new Event("racecart:orders-updated"));
        window.dispatchEvent(new Event("racecart:telemetry-refresh"));
      }
    } catch (err: unknown) {
      console.error("Error:", err);
      const message =
        err instanceof Error ? err.message : "Something went wrong";
      setError(message);
    } finally {
      setLoading(false);
    }
  }

  async function handleAsk(e: React.FormEvent) {
    e.preventDefault();
    await submitPrompt(prompt);
  }

  const refundResult =
    result?.toolCalled === "executeAtomicRefund"
      ? (result.toolResult as RefundToolResult | undefined)
      : undefined;
  const diagnoseResult =
    result?.toolCalled === "diagnoseOrderState"
      ? (result.toolResult as DiagnoseToolResult | undefined)
      : undefined;

  return (
    <section
      ref={sectionRef}
      className="rounded-2xl border border-[#E5E0D5] bg-[#FDFBF7]/90 backdrop-blur-md p-6 shadow-[0_3px_0_#E6E1D6] space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-[#231f1d]">
            AI Triage &amp; Refund Copilot
          </h2>
          <p className="text-xs text-[#6F6860] mt-0.5">
            Inspect recent orders or issue ACID refunds via Gemini + Redis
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
          ref={inputRef}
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

      {isLoaded && isSignedIn && !result && !loading && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => {
              setPrompt("Check my recent orders");
              void submitPrompt("Check my recent orders");
            }}
            className="rounded-full border border-[#DFDBD2] bg-white/75 px-3 py-1 font-mono text-[11px] text-[#4A443F] hover:border-[#3194d6] hover:text-[#143f61] transition-colors cursor-pointer"
          >
            Check my recent orders
          </button>
        </div>
      )}

      {loading && (
        <div className="inline-flex items-center gap-2.5 rounded-2xl border border-[#96d5fc]/60 bg-white/50 backdrop-blur-md px-4 py-2.5 text-xs text-[#1e5a85] shadow-sm">
          <MessageLoading size={20} className="text-[#2179b5]" />
          <span>Analyzing arena state &amp; ledger...</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-700 font-medium">
          ERROR: {error}
        </div>
      )}

      {result && !loading && submittedPrompt && (
        <CommentThread
          promptLogo={<UserPromptLogo />}
          promptLabel="Triage Prompt"
          promptText={submittedPrompt}
          promptMeta={
            result.estimatedInputTokens ? (
              <span className="rounded-full bg-[#EFEBE2] px-2.5 py-0.5 font-mono text-[10px] font-medium text-[#5A534C]">
                ~{result.estimatedInputTokens} tokens
              </span>
            ) : undefined
          }
        >
          <ThreadReplyCard
            logo={<AiSparkLogo />}
            authorLabel="Last-Write AI Copilot"
            accent="blue"
            timestamp={replyTimestamp}
            badges={
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span
                  className={`rounded-md px-2 py-0.5 font-semibold text-white ${
                    result.cacheHit ? "bg-emerald-600" : "bg-[#2179b5]"
                  }`}
                >
                  {result.cacheHit ? "CACHE: HIT ($0)" : "CACHE: MISS (LLM)"}
                </span>
                <span
                  className={`rounded-md px-2 py-0.5 font-semibold ${
                    result.toolCalled
                      ? "bg-[#d8f0ff] text-[#143f61] border border-[#7dc3ee]/70"
                      : "bg-[#EFEBE2] text-[#4A443F]"
                  }`}
                >
                  TOOL: {result.toolCalled ?? "NONE"}
                </span>
              </div>
            }
          >
            <div className="space-y-1.5 text-[#231f1d] whitespace-pre-wrap leading-relaxed">
              {result.reply}
            </div>

            {/* Structured Refund Receipt Card */}
            {refundResult && !refundResult.error && refundResult.refundedOrderId && (
              <div className="mt-2 rounded-xl border border-emerald-200 bg-emerald-50/80 p-3 flex flex-wrap items-center justify-between gap-3 font-mono text-xs">
                <div className="space-y-0.5">
                  <div className="font-semibold text-emerald-900">
                    Atomic Refund Committed — Order #{refundResult.refundedOrderId}
                  </div>
                  <div className="text-[11px] text-emerald-800">
                    Credited ₹{((refundResult.amountRefunded ?? 0) / 100).toFixed(2)} • New bot wallet: ₹
                    {((refundResult.newBalance ?? 0) / 100).toFixed(2)}
                  </div>
                </div>
                <span className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                  Refunded &amp; Restocked
                </span>
              </div>
            )}

            {/* Structured Order Diagnosis Chips */}
            {diagnoseResult && Array.isArray(diagnoseResult.orders) && (
              <div className="mt-2 rounded-xl border border-[#d8eaf6] bg-[#f4faff]/85 p-3 space-y-2">
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] text-[#1e5a85]">
                  <span>
                    Stock: <strong>{diagnoseResult.stock ?? 0}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    Wallet:{" "}
                    <strong>
                      ₹{((diagnoseResult.walletBalancePaisa ?? 0) / 100).toFixed(2)}
                    </strong>
                  </span>
                </div>

                {diagnoseResult.orders.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {diagnoseResult.orders.map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        disabled={o.status !== "COMPLETED"}
                        onClick={() => {
                          const next = `Refund order ${o.id}`;
                          setPrompt(next);
                          void submitPrompt(next);
                        }}
                        className={`rounded-lg border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                          o.status === "COMPLETED"
                            ? "border-[#7dc3ee] bg-white text-[#143f61] hover:bg-[#e4f5ff] cursor-pointer"
                            : "border-[#DFDBD2] bg-[#F3EFE6] text-[#8B8379] cursor-default"
                        }`}
                      >
                        #{o.id} • ₹{(o.totalAmount / 100).toFixed(0)} •{" "}
                        {o.status === "CANCELLED" ? "REFUNDED" : o.status}
                        {o.status === "COMPLETED" ? " (Click to refund)" : ""}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </ThreadReplyCard>
        </CommentThread>
      )}
    </section>
  );
}
