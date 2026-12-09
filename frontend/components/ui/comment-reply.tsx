"use client";

import * as React from "react";

export interface ThreadReplyCardProps {
  logo: React.ReactNode;
  authorLabel: string;
  badges?: React.ReactNode;
  timestamp?: string;
  children: React.ReactNode;
  accent?: "blue" | "emerald" | "rose" | "neutral";
  actions?: React.ReactNode;
}

const ACCENT_BORDER: Record<NonNullable<ThreadReplyCardProps["accent"]>, string> = {
  blue: "border-[#9fd8fb] bg-gradient-to-br from-[#f2faff]/95 to-white/95",
  emerald: "border-emerald-200 bg-emerald-50/60",
  rose: "border-rose-200 bg-rose-50/70",
  neutral: "border-[#E5E0D5] bg-white/90",
};

export function CommentThread({
  promptLogo,
  promptLabel,
  promptText,
  promptMeta,
  children,
}: {
  promptLogo: React.ReactNode;
  promptLabel: string;
  promptText: string;
  promptMeta?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      {/* Parent Comment / Trigger */}
      <div className="rounded-2xl border border-[#E5E0D5] bg-white/85 backdrop-blur-md p-4 shadow-[0_2px_10px_rgba(28,25,23,0.04)]">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-[#DFDBD2] bg-[#FAF8F3] text-[#231f1d]">
              {promptLogo}
            </span>
            <span className="font-mono text-xs font-semibold uppercase tracking-wider text-[#231f1d]">
              {promptLabel}
            </span>
          </div>
          {promptMeta}
        </div>
        <p className="text-sm text-[#231f1d] leading-relaxed pl-9">
          {promptText}
        </p>
      </div>

      {/* Threaded Replies with Vertical Connector */}
      <div className="relative pl-5 sm:pl-7 space-y-3 before:content-[''] before:absolute before:left-2.5 sm:before:left-3.5 before:top-0 before:bottom-3 before:w-0.5 before:rounded-full before:bg-gradient-to-b before:from-[#66c5ff] before:via-[#bae3fc] before:to-[#e5e0d5]">
        {children}
      </div>
    </div>
  );
}

export function ThreadReplyCard({
  logo,
  authorLabel,
  badges,
  timestamp,
  children,
  accent = "blue",
  actions,
}: ThreadReplyCardProps) {
  return (
    <div
      className={`relative rounded-2xl border backdrop-blur-md p-4 shadow-[0_3px_12px_rgba(33,121,181,0.06)] transition-colors ${ACCENT_BORDER[accent]}`}
    >
      {/* Horizontal branch connector tick */}
      <span
        aria-hidden="true"
        className="absolute -left-2.5 sm:-left-3.5 top-5 h-0.5 w-2.5 sm:w-3.5 bg-[#9fd8fb]"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-7 w-7 items-center justify-center rounded-xl border border-[#7dc3ee]/70 bg-gradient-to-br from-[#66c5ff] to-[#2179b5] text-white shadow-sm">
            {logo}
          </span>
          <span className="font-mono text-xs font-semibold text-[#123957]">
            {authorLabel}
          </span>
          {badges}
        </div>
        {timestamp && (
          <span className="font-mono text-[11px] text-[#6F6860]">
            {timestamp}
          </span>
        )}
      </div>

      <div className="pl-0 sm:pl-9 text-xs sm:text-[13px] text-[#231f1d] leading-relaxed space-y-2.5">
        {children}
      </div>

      {actions && (
        <div className="mt-3 pl-0 sm:pl-9 flex flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}

