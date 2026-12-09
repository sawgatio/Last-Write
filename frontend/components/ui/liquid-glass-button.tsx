"use client";

import * as React from "react";
import Link from "next/link";
import { MessageLoading } from "./message-loading";

export type LiquidButtonVariant = "primary" | "deep" | "soft" | "cream" | "default";
export type LiquidButtonSize = "sm" | "default" | "lg";

const VARIANT_CLASSES: Record<LiquidButtonVariant, string> = {
  // Signature Wondering + Liquid Glass 3-shade sky blue
  primary:
    "bg-[#66c5ff]/85 hover:bg-[#7ad0ff]/90 text-[#0d2a42] border border-[#3194d6]/70 shadow-[0_6px_18px_rgba(33,121,181,0.22),0_3px_0_#2179b5,inset_0_2px_1px_rgba(255,255,255,0.75),inset_0_-2px_2px_rgba(33,121,181,0.22)]",
  // Deep ocean blue liquid glass (for Naive Burst contrast)
  deep:
    "bg-[#215784]/90 hover:bg-[#286699]/95 text-[#f2faff] border border-[#173d5e]/80 shadow-[0_6px_18px_rgba(18,45,68,0.24),0_3px_0_#122d44,inset_0_2px_1px_rgba(168,225,255,0.38),inset_0_-2px_2px_rgba(10,25,40,0.35)]",
  // Soft ice-blue liquid glass (for Idempotency Replay)
  soft:
    "bg-[#d8f0ff]/75 hover:bg-[#e5f5ff]/85 text-[#143f61] border border-[#7dc3ee]/80 shadow-[0_6px_16px_rgba(86,165,214,0.18),0_3px_0_#56a5d6,inset_0_2px_1px_rgba(255,255,255,0.9),inset_0_-2px_2px_rgba(86,165,214,0.18)]",
  // Warm frosted cream liquid glass (Sign In / Refresh / Reset Defaults)
  cream:
    "bg-[#fdfbf7]/78 hover:bg-white/90 text-[#231f1d] border border-[#dcd7cc]/90 shadow-[0_4px_14px_rgba(28,25,23,0.07),0_3px_0_#d9d3c6,inset_0_2px_1px_rgba(255,255,255,0.95),inset_0_-2px_2px_rgba(180,170,155,0.14)]",
  // Clear neutral liquid glass
  default:
    "bg-white/35 hover:bg-white/55 text-[#1e293b] border border-white/60 shadow-[0_4px_14px_rgba(0,0,0,0.08),inset_0_1px_1px_rgba(255,255,255,0.85),inset_0_-1px_2px_rgba(0,0,0,0.06)]",
};

const SIZE_CLASSES: Record<LiquidButtonSize, string> = {
  sm: "h-9 px-3.5 text-[11px] rounded-xl gap-1.5",
  default: "h-10 px-5 text-xs rounded-xl gap-2",
  lg: "h-11 px-6 text-xs rounded-2xl gap-2",
};

export function LiquidGlassFilter() {
  return (
    <svg className="hidden" aria-hidden="true">
      <defs>
        <filter
          id="liquid-glass-distortion"
          x="0%"
          y="0%"
          width="100%"
          height="100%"
          colorInterpolationFilters="sRGB"
        >
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.035 0.035"
            numOctaves="1"
            seed="2"
            result="turbulence"
          />
          <feGaussianBlur
            in="turbulence"
            stdDeviation="2"
            result="blurredNoise"
          />
          <feDisplacementMap
            in="SourceGraphic"
            in2="blurredNoise"
            scale="24"
            xChannelSelector="R"
            yChannelSelector="B"
            result="displaced"
          />
          <feGaussianBlur in="displaced" stdDeviation="1.5" result="finalBlur" />
          <feComposite in="finalBlur" in2="finalBlur" operator="over" />
        </filter>
      </defs>
    </svg>
  );
}

export interface LiquidButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: LiquidButtonVariant;
  size?: LiquidButtonSize;
  loading?: boolean;
  href?: string;
}

export function LiquidButton({
  children,
  className = "",
  variant = "primary",
  size = "default",
  loading = false,
  disabled,
  href,
  type = "button",
  ...props
}: LiquidButtonProps) {
  const baseClasses = [
    "relative inline-flex items-center justify-center overflow-hidden font-mono font-semibold uppercase tracking-wider select-none",
    "backdrop-blur-md transition-all duration-150 cursor-pointer",
    "active:translate-y-[2px] disabled:opacity-55 disabled:cursor-not-allowed disabled:active:translate-y-0",
    VARIANT_CLASSES[variant],
    SIZE_CLASSES[size],
    className,
  ].join(" ");

  const innerContent = (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-b from-white/40 via-white/5 to-transparent"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] opacity-30"
        style={{ backdropFilter: 'url("#liquid-glass-distortion")' }}
      />
      <span className="relative z-10 inline-flex items-center justify-center gap-2">
        {loading ? (
          <span className="inline-flex items-center gap-2 bg-transparent">
            <MessageLoading size={18} className="opacity-90" />
            <span>{children}</span>
          </span>
        ) : (
          children
        )}
      </span>
    </>
  );

  if (href) {
    return (
      <Link href={href} className={baseClasses}>
        {innerContent}
      </Link>
    );
  }

  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={baseClasses}
      {...props}
    >
      {innerContent}
    </button>
  );
}

