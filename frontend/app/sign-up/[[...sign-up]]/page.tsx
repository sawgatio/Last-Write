import { Suspense } from "react";
import Link from "next/link";
import { SignUp } from "@clerk/nextjs";
import { LiquidGlassLogoReveal } from "@/components/ui/liquid-glass-logo-reveal";
import { MessageLoading } from "@/components/ui/message-loading";

export default function SignUpPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <div className="mb-6 flex flex-col items-center gap-2 text-center">
        <div className="overflow-hidden rounded-3xl border border-[#cce7fa] bg-[#e4f4ff] shadow-[0_10px_30px_rgba(33,121,181,0.14)]">
          <LiquidGlassLogoReveal
            size={96}
            background="#e4f4ff"
            logoColor="#1d74b8"
            loop={true}
          />
        </div>
        <h1 className="text-lg font-semibold tracking-tight text-[#231f1d]">
          Last-Write
        </h1>
        <p className="text-xs text-[#6F6860]">
          Create an account to unlock custom concurrency benchmarks
        </p>
      </div>

      <Suspense
        fallback={
          <div className="inline-flex items-center gap-2 rounded-2xl border border-white/60 bg-white/50 backdrop-blur-md px-4 py-3 text-xs text-[#1e5a85]">
            <MessageLoading size={20} className="text-[#2179b5]" />
            <span>Loading sign-up...</span>
          </div>
        }
      >
        <SignUp />
      </Suspense>

      <Link
        href="/"
        className="mt-5 font-mono text-xs text-[#6F6860] underline hover:text-[#231f1d]"
      >
        ← Back to Guest Arena
      </Link>
    </div>
  );
}
