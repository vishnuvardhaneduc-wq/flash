"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { Train, ArrowRight, Clock, MapPin, Loader2, Database, Sparkles, ShieldCheck, Heart } from "lucide-react"
import { DemoDataBanner } from "@/components/train/DemoDataBanner"
import { TrainSearchBox } from "@/components/search/TrainSearchBox"
import { useTrainSearch } from "@/hooks/useTrainSearch"
import { useFavourites } from "@/hooks/useFavourites"
import { EmptyState } from "@/components/ui/EmptyState"
import { ErrorState } from "@/components/ui/ErrorState"

export default function TrackSearchPage() {
  const router = useRouter()
  const [activeQuery, setActiveQuery] = useState("")
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const { data: searchResults, isLoading, isError, refetch } = useTrainSearch(activeQuery)
  const { isFavourite, toggleFavourite } = useFavourites()

  return (
    <div className="flex-1 flex flex-col bg-[#fffef0]">
      <DemoDataBanner />

      {/* Hero Section */}
      <section className="relative z-30 py-12 md:py-20 px-4 sm:px-6 lg:px-8 border-b border-[#004449]/10">
        <div className="max-w-4xl mx-auto text-center space-y-6">
          {/* Trust Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#d7ffc2] text-[#004449] text-xs font-semibold tracking-wide shadow-sm">
            <span className="flex h-2 w-2 rounded-full bg-[#10b981] animate-ping" />
            <Database className="w-3.5 h-3.5 text-[#004449]" />
            <span>RailCore Live Stream • 10,000+ Indian Trains Active</span>
          </div>

          <h1 className="text-3xl sm:text-5xl md:text-6xl font-extrabold text-[#004449] tracking-tight leading-[1.15]">
            Know your train. <br />
            <span className="text-[#483cff]">Explore your journey.</span>
          </h1>

          <p className="text-base sm:text-lg text-[#004449]/70 max-w-2xl mx-auto font-normal">
            Live train tracking on interactive route maps, delay intelligence,
            upcoming station countdowns, and travel companions.
          </p>

          {/* Autocomplete Search Box */}
          <div className="mt-8">
            <TrainSearchBox onSelectTrain={(num) => router.push(`/track/${num}`)} />
          </div>
        </div>
      </section>

      {/* Suggested & Popular Trains */}
      <section className="py-10 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto w-full space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Train className="w-5 h-5 text-[#483cff]" />
            <h2 className="text-xl font-bold text-[#004449]">Featured Trains</h2>
          </div>
          <span suppressHydrationWarning className="text-xs text-[#004449]/60 font-medium">
            {mounted && !isLoading
              ? `${searchResults?.length || 0} active routes`
              : "Active routes"}
          </span>
        </div>

        {!mounted || isLoading ? (
          <div className="flex flex-col items-center justify-center py-20 text-[#004449]/60 gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#483cff]" />
            <span className="text-sm font-semibold">Loading trains from Supabase & RailCore...</span>
          </div>
        ) : isError ? (
          <ErrorState
            title="Failed to fetch train schedules"
            message="Could not connect to the railway database. Please verify your connection."
            onRetry={() => refetch()}
          />
        ) : searchResults && searchResults.length === 0 ? (
          <EmptyState
            title="No trains found"
            description="No train routes matched your query. Try searching for Rajdhani or Shatabdi."
            actionLabel="Reset Search"
            onAction={() => setActiveQuery("")}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {searchResults?.map((train) => {
              const num = train.train_number || train.trainNumber || ""
              const name = train.train_name || train.trainName || ""
              const origin = train.origin_name || train.originName || ""
              const origCode = train.origin_code || train.originCode || ""
              const dest = train.destination_name || train.destinationName || ""
              const destCode = train.destination_code || train.destinationCode || ""
              const status = train.status || "ON_TIME"
              const delay = train.delayMinutes ?? 0

              return (
                <Link
                  key={num}
                  href={`/track/${num}`}
                  className="group bg-white rounded-2xl p-6 border border-[#004449]/10 hover:border-[#483cff]/40 shadow-sm hover:shadow-card transition-all flex flex-col justify-between"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-mono font-bold px-2.5 py-1 rounded bg-[#004449]/5 text-[#004449]">
                          #{num}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault()
                            e.stopPropagation()
                            toggleFavourite({
                              trainNumber: num,
                              trainName: name,
                              originCode: origCode,
                              destinationCode: destCode,
                            })
                          }}
                          className={`p-1.5 rounded-full transition-colors ${
                            isFavourite(num)
                              ? "text-rose-500 bg-rose-50"
                              : "text-gray-400 hover:text-rose-500 hover:bg-gray-100"
                          }`}
                          title="Save to favourites"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isFavourite(num) ? "fill-rose-500" : ""}`} />
                        </button>
                      </div>
                      <span
                        className={`text-[11px] font-bold px-3 py-1 rounded-full ${
                          status === "ON_TIME"
                            ? "bg-[#d7ffc2] text-[#004449] border border-[#004449]/15"
                            : "bg-[#fef3c7] text-[#92400e] border border-amber-300"
                        }`}
                      >
                        {status === "ON_TIME" ? "● On Time" : `▲ ${delay}m Late`}
                      </span>
                    </div>

                    <div>
                      <h3 className="font-bold text-lg text-[#004449] group-hover:text-[#483cff] transition-colors">
                        {name}
                      </h3>
                      <div className="flex items-center gap-1.5 text-xs text-[#004449]/65 mt-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#483cff]" />
                        <span>
                          {origin} ({origCode}) → {dest} ({destCode})
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#004449]/5 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-1.5 text-[#004449]/70 font-medium">
                      <Clock className="w-3.5 h-3.5 text-[#004449]/50" />
                      <span>Next: {train.nextStation?.name || "Terminus"}</span>
                    </div>
                    <span className="text-[#483cff] font-extrabold group-hover:translate-x-1 transition-transform flex items-center gap-0.5">
                      Track Live <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
