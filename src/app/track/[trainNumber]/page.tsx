"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { notFound, useParams } from "next/navigation"
import { getMockTrainByNumber } from "@/lib/mock-provider"
import { DemoDataBanner } from "@/components/train/DemoDataBanner"
import { useTrainStatus } from "@/hooks/useTrainStatus"
import { useFavourites } from "@/hooks/useFavourites"
import { useToast } from "@/components/ui/Toast"
import { ErrorState } from "@/components/ui/ErrorState"
import { ErrorBoundary } from "@/components/ui/ErrorBoundary"
import {
  Train,
  MapPin,
  Clock,
  Navigation,
  BarChart3,
  Compass,
  ArrowRight,
  Share2,
  Heart,
  Radio,
  CheckCircle2,
  Bell,
  Utensils,
  Zap,
  RotateCcw,
  Flag,
  Check,
  AlertCircle,
  X,
  Copy,
  Loader2,
} from "lucide-react"

// Dynamic import for MapLibre map component to prevent SSR window errors
const JourneyMap = dynamic(
  () => import("@/components/map/JourneyMap").then((mod) => mod.JourneyMap),
  {
    ssr: false,
    loading: () => (
      <div className="w-full h-[460px] sm:h-[540px] lg:h-[620px] bg-[#FAF8E8] rounded-[24px] flex flex-col items-center justify-center gap-3 border border-[#004449]/15">
        <Navigation className="w-9 h-9 text-[#483cff] animate-bounce" />
        <span className="text-sm font-bold text-[#004449]">Initializing Live MapLibre Telemetry...</span>
      </div>
    ),
  }
)

export default function TrainTrackingPage() {
  const routeParams = useParams()
  const trainNumber = (routeParams?.trainNumber as string) || "12951"
  const { data: statusResponse, isLoading, isError, refetch } = useTrainStatus(trainNumber)
  const { isFavourite, toggleFavourite } = useFavourites()
  const { showToast } = useToast()

  const [isShareModalOpen, setIsShareModalOpen] = useState(false)
  const [shareExpiryHours, setShareExpiryHours] = useState<24 | 72 | 168>(24)
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string | null>(null)
  const [isCreatingShare, setIsCreatingShare] = useState(false)
  const [isAlarmActive, setIsAlarmActive] = useState(false)
  const [secondsAgo, setSecondsAgo] = useState(0)
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  // Fallback to local mock data if database is initialising
  const fallbackTrain = getMockTrainByNumber(trainNumber)
  const train = statusResponse?.data || fallbackTrain

  const isFav = isFavourite(trainNumber)

  // Live timer counting seconds since last observed refresh
  useEffect(() => {
    setSecondsAgo(0)
    const interval = setInterval(() => {
      setSecondsAgo((prev) => prev + 1)
    }, 1000)
    return () => clearInterval(interval)
  }, [train?.observedAt])

  if ((!mounted && !train) || (isLoading && !train)) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-32 px-4 gap-4 bg-[#fffef0]">
        <div className="w-14 h-14 rounded-full bg-[#d7ffc2] flex items-center justify-center text-[#004449]">
          <Radio className="w-7 h-7 text-[#483cff] animate-pulse" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-lg font-extrabold text-[#004449]">
            Connecting to Live Telemetry Feed
          </h2>
          <p className="text-xs text-[#004449]/70">
            Querying RailCore NTES satellite stream for Train #{trainNumber}...
          </p>
        </div>
      </div>
    )
  }

  if (isError && !train) {
    return (
      <div className="max-w-xl mx-auto py-20 px-4">
        <ErrorState
          title="Could not load train tracking"
          message="We were unable to establish a live telemetry connection for this train service."
          onRetry={() => refetch()}
        />
      </div>
    )
  }

  if (!train) {
    return notFound()
  }

  const handleCreateShareLink = async () => {
    setIsCreatingShare(true)
    try {
      const res = await fetch("/api/v1/shares", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trainNumber: train.trainNumber,
          expiresInHours: shareExpiryHours,
        }),
      })
      const json = await res.json()
      if (!res.ok || !json.success) {
        throw new Error(json?.error?.message || "Failed to generate share link")
      }
      setGeneratedShareUrl(json.data.shareUrl)
      await navigator.clipboard.writeText(json.data.shareUrl).catch(() => {})
      showToast("Secure live share link created & copied!", "success")
    } catch {
      showToast("Could not create share link right now.", "error")
    } finally {
      setIsCreatingShare(false)
    }
  }

  const handleCopyShareLink = async () => {
    const url = generatedShareUrl || (typeof window !== "undefined" ? window.location.href : "")
    await navigator.clipboard.writeText(url)
    showToast("Link copied to clipboard! Anyone with this link can track live.", "success")
    setIsShareModalOpen(false)
  }

  return (
    <div className="flex-1 flex flex-col bg-[#fffef0]">
      <DemoDataBanner
        trainNumber={train.trainNumber}
        observedAt={train.observedAt}
        dataOrigin={train.dataOrigin}
        freshness={statusResponse?.meta?.freshness}
      />

      {/* Dynamic Route Status Strip (Going signature mint wash panel) */}
      <div className="w-full bg-[#d7ffc2]/80 border-b border-[#004449]/10 px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#004449] text-white text-xs font-bold shadow-sm">
              <span className="h-2 w-2 rounded-full bg-[#0bff80] animate-ping" />
              LIVE TELEMETRY RADAR
            </span>
            <span className="text-[#004449] font-bold">{train.originName} ➔ {train.destinationName}</span>
            <span className="text-[#004449]/30">•</span>
            <span className="font-mono text-xs font-bold text-[#004449]">TRAIN #{train.trainNumber}</span>
          </div>

          <div className="flex items-center gap-4 text-xs font-bold text-[#004449]">
            <span className="flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 text-[#483cff] animate-pulse" />
              <span>NavIC/GPS Linked</span>
            </span>
            <span className="flex items-center gap-1 text-[#004449]/80 font-mono">
              <RotateCcw className="w-3.5 h-3.5 text-[#004449]/60" />
              <span>Updated {secondsAgo}s ago</span>
            </span>
          </div>
        </div>
      </div>

      {/* Master Centerpiece Dual Pane Layout (65% Map / 35% Timeline) */}
      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* LEFT PANE: MapLibre Interactive Map & Corridor Insights (8 cols) */}
          <section className="lg:col-span-8 flex flex-col gap-6">
            <ErrorBoundary
              fallbackTitle="Map view unavailable"
              fallbackMessage="Your browser could not initialize the interactive map. All station and ETA telemetry on the right remains live."
            >
              <JourneyMap
                trainNumber={train.trainNumber}
                currentPosition={train.currentPosition}
                stations={train.stations}
                speedKmh={train.speedKmh}
                progressPercentage={train.progressPercentage}
                totalDistanceKm={train.totalDistanceKm}
              />
            </ErrorBoundary>

            {/* Secondary Corridor Insights 4-Card Micro-Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-white p-4 rounded-[24px] border border-[#004449]/15 shadow-sm">
                <div className="text-[#004449]/70 text-xs font-bold">Current Velocity</div>
                <div className="text-2xl font-extrabold text-[#004449] mt-1">
                  {train.speedKmh} <span className="text-xs font-bold text-[#004449]/60">km/h</span>
                </div>
                <div className="text-[11px] font-bold text-[#004449] mt-1 flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#0bff80]" />
                  <span>Max: 130 km/h</span>
                </div>
              </div>

              <div className="bg-[#d7ffc2]/40 p-4 rounded-[24px] border border-[#004449]/15 shadow-sm">
                <div className="text-[#004449]/70 text-xs font-bold">Loco Power & Cab</div>
                <div className="text-lg font-extrabold text-[#004449] mt-1 font-mono">
                  WAP-7 #30412
                </div>
                <div className="text-[11px] font-semibold text-[#004449]/80 mt-1 truncate">
                  Vadodara Electric Shed
                </div>
              </div>

              <div className="bg-white p-4 rounded-[24px] border border-[#004449]/15 shadow-sm">
                <div className="text-[#004449]/70 text-xs font-bold">Rake Composition</div>
                <div className="text-2xl font-extrabold text-[#004449] mt-1">
                  20 <span className="text-xs font-bold text-[#004449]/60">Coaches</span>
                </div>
                <div className="text-[11px] font-semibold text-[#004449]/80 mt-1">
                  Smart LHB Tejas
                </div>
              </div>

              <div className="bg-[#d7ffc2]/40 p-4 rounded-[24px] border border-[#004449]/15 shadow-sm">
                <div className="text-[#004449]/70 text-xs font-bold">Next Food Service</div>
                <div className="text-lg font-extrabold text-[#483cff] mt-1 font-mono">
                  06:15 AM
                </div>
                <div className="text-[11px] font-semibold text-[#004449]/80 mt-1">
                  Morning Tea & Snacks
                </div>
              </div>
            </div>
          </section>

          {/* RIGHT PANE: Train Intelligence & Station Timeline (4 cols) */}
          <aside className="lg:col-span-4 flex flex-col gap-5">
            {/* Train Identity Card */}
            <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#004449]/15 shadow-sm space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#004449] text-[#d7ffc2] font-mono font-extrabold text-xs">
                      #{train.trainNumber}
                    </span>
                    <span className="text-xs text-[#004449] font-bold">Superfast Express</span>
                  </div>
                  <h2 className="text-xl font-extrabold text-[#004449] tracking-tight">
                    {train.trainName}
                  </h2>
                  <div className="text-xs font-semibold text-[#004449]/75 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-[#483cff]" />
                    <span>
                      {train.originName} ({train.originCode}) → {train.destinationName} ({train.destinationCode})
                    </span>
                  </div>
                </div>

                <button
                  onClick={() =>
                    toggleFavourite({
                      trainNumber: train.trainNumber,
                      trainName: train.trainName,
                      originCode: train.originCode,
                      destinationCode: train.destinationCode,
                    })
                  }
                  type="button"
                  title="Bookmark Train"
                  className={`h-10 w-10 rounded-full border flex items-center justify-center transition-all ${
                    isFav
                      ? "bg-red-50 border-red-200 text-red-500 shadow-sm"
                      : "bg-[#FAF8E8] border-[#004449]/15 text-[#004449] hover:text-red-500"
                  }`}
                >
                  <Heart className={`w-5 h-5 ${isFav ? "fill-red-500 text-red-500" : ""}`} />
                </button>
              </div>

              {/* Status Indicator Pill */}
              <div
                className={`p-3 rounded-[24px] border flex items-center justify-between ${
                  train.status === "ON_TIME"
                    ? "bg-[#d7ffc2] border-[#004449]/15 text-[#004449]"
                    : "bg-[#fef3c7] border-amber-300 text-[#92400e]"
                }`}
              >
                <div className="flex items-center gap-2">
                  <span
                    className={`h-2.5 w-2.5 rounded-full animate-pulse ${
                      train.status === "ON_TIME" ? "bg-[#0bff80]" : "bg-amber-600"
                    }`}
                  />
                  <span className="text-xs font-extrabold uppercase tracking-wide">
                    {train.status === "ON_TIME" ? "ON TIME • PERFECT RUN" : `DELAYED • ${train.delayMinutes} MIN`}
                  </span>
                </div>
                <span className="text-xs font-extrabold font-mono">
                  {train.status === "ON_TIME" ? "0m Delay" : `+${train.delayMinutes}m`}
                </span>
              </div>

              {/* Quick Action Buttons */}
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setIsShareModalOpen(true)}
                  className="w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full bg-[#483cff] hover:bg-[#392de0] text-white text-xs font-bold shadow-sm transition-all"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Share Live Link</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsAlarmActive(!isAlarmActive)
                    showToast(
                      isAlarmActive ? "Station Alarm Disabled" : "Station Alarm Set",
                      isAlarmActive ? "default" : "success",
                      isAlarmActive
                        ? "Wakeup alert disabled."
                        : `We'll alert you 20 mins before ${train.nextStation?.name || "destination"}.`
                    )
                  }}
                  className={`w-full flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-full border text-xs font-bold transition-all ${
                    isAlarmActive
                      ? "bg-[#d7ffc2] border-[#004449]/20 text-[#004449]"
                      : "bg-[#FAF8E8] hover:bg-[#EEEBD0] text-[#004449] border-[#004449]/15"
                  }`}
                >
                  <Bell className="w-3.5 h-3.5 text-amber-600" />
                  <span>{isAlarmActive ? "Alarm Set" : "Station Alarm"}</span>
                </button>
              </div>
            </div>

            {/* Bento Key Waypoints */}
            <div className="grid grid-cols-2 gap-3">
              {/* Next Halt Bento */}
              <div className="bg-white p-4 rounded-[24px] border border-[#004449]/15 shadow-sm flex flex-col justify-between">
                <div className="text-[11px] text-[#004449]/70 font-extrabold uppercase tracking-wider flex items-center gap-1">
                  <Navigation className="w-3 h-3 text-[#483cff]" />
                  <span>Next Halt</span>
                </div>
                <div className="my-2">
                  <div className="font-extrabold text-base text-[#004449] truncate">
                    {train.nextStation?.name || "Terminus"}
                  </div>
                  <div className="text-xs font-extrabold text-[#483cff]">
                    ETA: {train.nextStation?.actualArrival || "--"}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FAF8E8] border border-[#004449]/10 text-[11px] text-[#004449] font-bold">
                  Platform {train.nextStation?.platform || "1"}
                </div>
              </div>

              {/* Terminus Bento */}
              <div className="bg-[#d7ffc2]/50 p-4 rounded-[24px] border border-[#004449]/15 shadow-sm flex flex-col justify-between">
                <div className="text-[11px] text-[#004449] font-extrabold uppercase tracking-wider flex items-center gap-1">
                  <Flag className="w-3 h-3 text-[#004449]" />
                  <span>Terminus</span>
                </div>
                <div className="my-2">
                  <div className="font-extrabold text-base text-[#004449] truncate">
                    {train.destinationName}
                  </div>
                  <div className="text-xs font-extrabold text-[#004449]">
                    ETA: {train.stations[train.stations.length - 1]?.scheduledArrival}
                  </div>
                </div>
                <div className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d7ffc2] border border-[#004449]/15 text-[11px] text-[#004449] font-extrabold">
                  {train.durationHours} hrs total
                </div>
              </div>
            </div>

            {/* Live Station Timeline List */}
            <div className="bg-white p-5 sm:p-6 rounded-[24px] border border-[#004449]/15 shadow-sm flex flex-col">
              <div className="flex items-center justify-between mb-4">
                <h3 className="font-extrabold text-base text-[#004449]">Journey Timeline</h3>
                <span className="text-[11px] font-bold text-[#004449] font-mono bg-[#d7ffc2] px-2.5 py-0.5 rounded-full border border-[#004449]/15">
                  {train.stations.length} Halts
                </span>
              </div>

              {/* Timeline Track */}
              <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2.5 before:bottom-3 before:w-0.5 before:bg-[#004449]/15">
                {train.stations.map((st) => {
                  const isPassed = st.status === "PASSED"
                  const isCurrent = st.status === "CURRENT"

                  return (
                    <div
                      key={st.code}
                      className={`relative flex items-start justify-between ${
                        isCurrent
                          ? "p-3 rounded-[20px] bg-[#d7ffc2]/50 border border-[#004449]/15 -ml-2 pl-4"
                          : ""
                      }`}
                    >
                      {/* Timeline Dot Indicator */}
                      {isCurrent ? (
                        <span className="absolute -left-4 top-3.5 h-4 w-4 rounded-full bg-[#483cff] flex items-center justify-center ring-4 ring-[#d7ffc2]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#0bff80]" />
                        </span>
                      ) : (
                        <span
                          className={`absolute -left-6 top-1 h-3.5 w-3.5 rounded-full flex items-center justify-center ${
                            isPassed
                              ? "bg-[#004449] ring-4 ring-[#d7ffc2]"
                              : "bg-white ring-2 ring-[#004449]/30"
                          }`}
                        >
                          {isPassed && <Check className="w-2.5 h-2.5 text-white font-extrabold" />}
                        </span>
                      )}

                      <div>
                        <div className="flex items-center gap-1.5">
                          <h4
                            className={`font-bold text-xs sm:text-sm ${
                              isCurrent ? "text-[#483cff] font-extrabold" : "text-[#004449]"
                            }`}
                          >
                            {st.name}
                          </h4>
                          <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-[#FAF8E8] border border-[#004449]/15 text-[#004449]">
                            PF {st.platform}
                          </span>
                          {isCurrent && (
                            <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold bg-[#483cff] text-white">
                              NOW
                            </span>
                          )}
                        </div>
                        <div className="text-xs text-[#004449]/70 mt-0.5">
                          {isPassed
                            ? `Departed ${st.actualArrival || st.scheduledArrival} (Actual)`
                            : isCurrent
                            ? `At Station • Through Platform ${st.platform}`
                            : `Expected ${st.scheduledArrival} (Estimated)`}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-xs font-bold font-mono px-2 py-0.5 rounded-full ${
                            isPassed
                              ? "bg-emerald-50 text-emerald-800"
                              : isCurrent
                              ? "bg-[#483cff] text-white"
                              : "bg-gray-100 text-gray-700"
                          }`}
                        >
                          {st.scheduledArrival}
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </aside>
        </div>
      </div>

      {/* Share Modal Dialog */}
      {isShareModalOpen && (
        <div className="fixed inset-0 z-50 bg-[#004449]/50 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in">
          <div className="bg-[#fffef0] rounded-[24px] border border-[#004449]/20 max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-[#483cff] text-white flex items-center justify-center">
                  <Share2 className="w-4 h-4" />
                </div>
                <h3 className="font-extrabold text-base text-[#004449]">Share Live Journey</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                aria-label="Close share modal"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-black/10 text-[#004449]/60"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-[#004449]/75">
              Generate a secure, read-only live tracking link for{" "}
              <strong>{train.trainName} (#{train.trainNumber})</strong>. No personal account data is exposed.
            </p>

            {/* Expiry Selector */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#004449]/60">
                Link Expiry
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { label: "24 Hours", hours: 24 },
                    { label: "3 Days", hours: 72 },
                    { label: "7 Days", hours: 168 },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => {
                      setShareExpiryHours(opt.hours)
                      setGeneratedShareUrl(null)
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold border transition-all min-h-[44px] ${
                      shareExpiryHours === opt.hours
                        ? "bg-[#004449] text-white border-[#004449]"
                        : "bg-white text-[#004449] border-[#004449]/15 hover:bg-[#d7ffc2]/40"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {!generatedShareUrl ? (
              <button
                type="button"
                onClick={handleCreateShareLink}
                disabled={isCreatingShare}
                className="w-full py-3 px-4 rounded-full bg-[#483cff] hover:bg-[#392de0] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 transition-colors min-h-[44px]"
              >
                {isCreatingShare ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Generating Secure Link...</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Generate & Copy Live Link</span>
                  </>
                )}
              </button>
            ) : (
              <div className="flex items-center gap-2 p-2 rounded-xl bg-white border border-[#004449]/15">
                <input
                  type="text"
                  readOnly
                  value={generatedShareUrl}
                  className="w-full text-base sm:text-xs font-mono text-[#004449] bg-transparent outline-none truncate"
                />
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="px-3 py-2 rounded-lg bg-[#483cff] hover:bg-[#392de0] text-white text-xs font-bold flex items-center gap-1 shrink-0 min-h-[44px]"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
