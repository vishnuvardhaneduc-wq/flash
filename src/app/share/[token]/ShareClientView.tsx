"use client"

import React, { useEffect, useState } from "react"
import Link from "next/link"
import dynamic from "next/dynamic"
import { TrainDetail } from "@/lib/mock-provider"
import { DemoDataBanner } from "@/components/train/DemoDataBanner"
import { Train, Clock, MapPin, ShieldAlert, ArrowRight, Radio, Loader2 } from "lucide-react"

const JourneyMap = dynamic(
  () => import("@/components/map/JourneyMap").then((m) => m.JourneyMap),
  { ssr: false }
)

interface SharePayload {
  train: TrainDetail
  expiresAt: string
}

export function ShareClientView({ token }: { token: string }) {
  const [data, setData] = useState<SharePayload | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [isLoading, setIsLoading] = useState(true)

  useEffect(() => {
    let active = true

    async function loadShare() {
      try {
        const res = await fetch(`/api/v1/shares/${encodeURIComponent(token)}`, {
          cache: "no-store",
        })
        const json = await res.json()
        if (!res.ok || !json.success) {
          if (active) {
            setError(json?.error?.message || "This shared journey is no longer available.")
          }
        } else if (active) {
          setData(json.data)
          setError(null)
        }
      } catch {
        if (active) {
          setError("Unable to load shared journey right now.")
        }
      } finally {
        if (active) setIsLoading(false)
      }
    }

    loadShare()
    const timer = setInterval(loadShare, 30000)
    return () => {
      active = false
      clearInterval(timer)
    }
  }, [token])

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-32 px-4 gap-4 bg-[#fffef0]">
        <Loader2 className="w-8 h-8 text-[#483cff] animate-spin" />
        <p className="text-sm font-bold text-[#004449]">Loading shared live journey...</p>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-28 px-4 text-center bg-[#fffef0]">
        <div className="max-w-md bg-white rounded-3xl p-8 border border-[#004449]/15 shadow-sm space-y-4">
          <div className="w-12 h-12 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-extrabold text-[#004449]">
            This shared journey is no longer available.
          </h1>
          <p className="text-sm text-[#004449]/70">
            The share link may have expired or been revoked by its creator.
          </p>
          <Link
            href="/track"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#483cff] hover:bg-[#392de0] text-white text-sm font-bold transition-colors min-h-[44px]"
          >
            <span>Search Live Trains</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    )
  }

  const { train, expiresAt } = data

  return (
    <div className="flex-1 flex flex-col bg-[#fffef0]">
      <DemoDataBanner
        trainNumber={train.trainNumber}
        observedAt={train.observedAt}
        dataOrigin={train.dataOrigin}
      />

      <div className="w-full bg-[#d7ffc2]/80 border-b border-[#004449]/10 px-4 sm:px-6 lg:px-8 py-2.5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-[#004449]">
          <span className="inline-flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 text-[#483cff]" />
            <span>Read-Only Shared Live Journey • #{train.trainNumber} {train.trainName}</span>
          </span>
          <span className="text-[#004449]/70 font-mono">
            Expires: {new Date(expiresAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8">
          <JourneyMap
            trainNumber={train.trainNumber}
            currentPosition={train.currentPosition}
            stations={train.stations}
            speedKmh={train.speedKmh}
            progressPercentage={train.progressPercentage}
            totalDistanceKm={train.totalDistanceKm}
          />
        </div>

        <div className="lg:col-span-4 space-y-4">
          <div className="bg-white rounded-3xl p-6 border border-[#004449]/15 shadow-sm space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-full bg-[#d7ffc2] flex items-center justify-center text-[#004449]">
                <Train className="w-5 h-5" />
              </div>
              <div>
                <h1 className="font-extrabold text-lg text-[#004449] leading-tight">
                  {train.trainName}
                </h1>
                <p className="text-xs font-mono text-[#004449]/70">
                  #{train.trainNumber} • {train.originCode} ➔ {train.destinationCode}
                </p>
              </div>
            </div>

            <div
              className={`p-3 rounded-2xl border flex items-center justify-between text-xs font-bold ${
                train.status === "ON_TIME"
                  ? "bg-[#d7ffc2] border-[#004449]/15 text-[#004449]"
                  : "bg-[#fef3c7] border-amber-300 text-[#92400e]"
              }`}
            >
              <span>{train.status === "ON_TIME" ? "ON TIME" : `DELAYED • ${train.delayMinutes}m`}</span>
              <span>{train.progressPercentage}% Complete</span>
            </div>

            <div className="space-y-2.5 text-sm">
              <div className="p-3 rounded-2xl bg-[#FAF8E8] border border-[#004449]/10">
                <div className="text-[11px] font-bold uppercase text-[#004449]/60">Current Station</div>
                <div className="font-bold text-[#004449] flex items-center gap-1.5 mt-0.5">
                  <MapPin className="w-4 h-4 text-[#483cff]" />
                  <span>{train.currentStation?.name} ({train.currentStation?.code})</span>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-[#FAF8E8] border border-[#004449]/10">
                <div className="text-[11px] font-bold uppercase text-[#004449]/60">Next Station</div>
                <div className="font-bold text-[#004449] flex items-center gap-1.5 mt-0.5">
                  <Clock className="w-4 h-4 text-[#004449]" />
                  <span>
                    {train.nextStation
                      ? `${train.nextStation.name} (${train.nextStation.code}) • ETA ${train.nextStation.actualArrival || train.nextStation.scheduledArrival}`
                      : "Destination Reached"}
                  </span>
                </div>
              </div>
            </div>

            <Link
              href={`/track/${train.trainNumber}`}
              className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 rounded-full bg-[#483cff] hover:bg-[#392de0] text-white text-xs font-bold transition-colors min-h-[44px]"
            >
              <span>Open Full Interactive Tracker</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  )
}
