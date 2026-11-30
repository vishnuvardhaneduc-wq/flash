"use client"

import React, { useState, useEffect } from "react"
import { Radio, ShieldCheck, Info, AlertTriangle } from "lucide-react"

export function DemoDataBanner({
  trainNumber,
  observedAt,
  dataOrigin = "LIVE",
  freshness = "FRESH",
}: {
  trainNumber?: string
  observedAt?: string
  dataOrigin?: "LIVE" | "MOCK"
  freshness?: "FRESH" | "STALE" | "APPROXIMATE"
}) {
  const [formattedTime, setFormattedTime] = useState<string | null>(null)

  useEffect(() => {
    if (observedAt) {
      try {
        setFormattedTime(
          new Date(observedAt).toLocaleTimeString("en-IN", { timeZone: "Asia/Kolkata" })
        )
      } catch {
        setFormattedTime(new Date(observedAt).toLocaleTimeString())
      }
    }
  }, [observedAt])

  const isMock = dataOrigin === "MOCK"
  const isStale = freshness === "STALE"

  if (isMock) {
    return (
      <aside
        aria-label="Demo notice"
        className="bg-[#FEF3C7] border-b border-amber-300 px-4 py-2 text-xs text-[#92400E] flex flex-wrap items-center justify-between gap-2 shadow-sm"
      >
        <div className="flex items-center gap-2 font-medium">
          <span className="flex items-center justify-center w-5 h-5 rounded-full bg-amber-200 text-[#92400E]">
            <Info className="w-3.5 h-3.5" />
          </span>
          <span className="flex items-center gap-1.5 flex-wrap">
            <strong className="font-extrabold uppercase tracking-wide">Demo Data</strong>
            <span className="opacity-60">•</span>
            <span>
              Simulated schedule fallback via MockRailwayProvider{" "}
              {trainNumber ? `(#${trainNumber})` : ""}
            </span>
          </span>
        </div>

        <div className="flex items-center gap-3 text-[11px] font-medium">
          <span>Source: MockRailwayProvider</span>
          {formattedTime && (
            <span suppressHydrationWarning className="hidden sm:inline font-mono">
              • Observation: {formattedTime} IST
            </span>
          )}
        </div>
      </aside>
    )
  }

  return (
    <aside
      aria-label="Live radar notice"
      className="bg-[#004449] border-b border-[#002629] px-4 py-2 text-xs text-[#fffef0] flex flex-wrap items-center justify-between gap-2 shadow-sm"
    >
      <div className="flex items-center gap-2 font-medium">
        <span className="flex items-center justify-center w-5 h-5 rounded-full bg-[#d7ffc2] text-[#004449]">
          <Radio className="w-3.5 h-3.5 text-[#004449] animate-pulse" />
        </span>
        <span className="flex items-center gap-1.5 flex-wrap">
          <strong className="font-extrabold text-[#0bff80] uppercase tracking-wide">
            Live Telemetry Active
          </strong>
          <span className="text-[#fffef0]/60">•</span>
          <span>
            RailCore NTES &amp; GPS Satellite Feed {trainNumber ? `(#${trainNumber})` : ""}
          </span>
          {isStale && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-200 text-[10px] font-bold">
              <AlertTriangle className="w-3 h-3" />
              Stale
            </span>
          )}
        </span>
      </div>

      <div className="flex items-center gap-3 text-[11px] text-[#fffef0]/80">
        <span className="flex items-center gap-1">
          <ShieldCheck className="w-3.5 h-3.5 text-[#0bff80]" />
          <span>Real-time Indian Railways Stream</span>
        </span>
        {formattedTime && (
          <span suppressHydrationWarning className="hidden sm:inline font-mono text-[#d7ffc2]">
            • Updated: {formattedTime} IST
          </span>
        )}
      </div>
    </aside>
  )
}
