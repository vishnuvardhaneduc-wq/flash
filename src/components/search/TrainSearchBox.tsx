"use client"

import React, { useState, useEffect, useRef, useMemo } from "react"
import { useRouter } from "next/navigation"
import { Search, X, Clock, Train, ArrowRight, CornerDownLeft, Sparkles } from "lucide-react"
import { MOCK_TRAINS, TrainDetail } from "@/lib/mock-provider"
import { useTrainSearch } from "@/hooks/useTrainSearch"

interface TrainSuggestionItem {
  trainNumber: string
  trainName: string
  originCode: string
  originName: string
  destinationCode: string
  destinationName: string
  status?: string
  delayMinutes?: number
}

export function TrainSearchBox({
  onSelectTrain,
  placeholder = "Enter Train Number (e.g. 12951) or Name (Rajdhani)...",
}: {
  onSelectTrain?: (trainNumber: string) => void
  placeholder?: string
}) {
  const router = useRouter()
  const [query, setQuery] = useState("")
  const [debouncedQuery, setDebouncedQuery] = useState("")
  const [isOpen, setIsOpen] = useState(false)
  const [selectedIndex, setSelectedIndex] = useState(-1)
  const [recentSearches, setRecentSearches] = useState<string[]>([])
  const [confirmClearRecents, setConfirmClearRecents] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)

  // Debounce API search query by 200ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query)
    }, 200)
    return () => clearTimeout(timer)
  }, [query])

  // Server-side query via TanStack Query
  const { data: serverResults, isLoading } = useTrainSearch(debouncedQuery)

  // Instant local filtering from MOCK_TRAINS (0ms latency fallback)
  const localMatches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return MOCK_TRAINS.filter(
      (t) =>
        t.trainNumber.toLowerCase().includes(q) ||
        t.trainName.toLowerCase().includes(q) ||
        t.originCode.toLowerCase().includes(q) ||
        t.destinationCode.toLowerCase().includes(q) ||
        t.originName.toLowerCase().includes(q) ||
        t.destinationName.toLowerCase().includes(q)
    ).map((t) => ({
      trainNumber: t.trainNumber,
      trainName: t.trainName,
      originCode: t.originCode,
      originName: t.originName,
      destinationCode: t.destinationCode,
      destinationName: t.destinationName,
      status: t.status,
      delayMinutes: t.delayMinutes,
    }))
  }, [query])

  // Combine results with duplicate elimination
  const combinedResults: TrainSuggestionItem[] = useMemo(() => {
    if (!query.trim()) return []

    const map = new Map<string, TrainSuggestionItem>()

    // Priority 1: Server/Supabase results
    if (serverResults && serverResults.length > 0) {
      serverResults.forEach((item) => {
        const num = item.train_number || item.trainNumber || ""
        if (num) {
          map.set(num, {
            trainNumber: num,
            trainName: item.train_name || item.trainName || "",
            originCode: item.origin_code || item.originCode || "",
            originName: item.origin_name || item.originName || "",
            destinationCode: item.destination_code || item.destinationCode || "",
            destinationName: item.destination_name || item.destinationName || "",
            status: item.status || "ON_TIME",
            delayMinutes: item.delayMinutes || 0,
          })
        }
      })
    }

    // Priority 2: Local instant matches to fill any gaps
    localMatches.forEach((item) => {
      if (!map.has(item.trainNumber)) {
        map.set(item.trainNumber, item)
      }
    })

    return Array.from(map.values())
  }, [serverResults, localMatches, query])

  // Load recent searches from localStorage
  useEffect(() => {
    try {
      const stored = localStorage.getItem("rg_recent_trains")
      if (stored) {
        setRecentSearches(JSON.parse(stored).slice(0, 5))
      }
    } catch {
      // Ignored
    }
  }, [])

  const saveRecentSearch = (trainNumber: string) => {
    try {
      const updated = Array.from(new Set([trainNumber, ...recentSearches])).slice(0, 5)
      setRecentSearches(updated)
      localStorage.setItem("rg_recent_trains", JSON.stringify(updated))
    } catch {
      // Ignored
    }
  }

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  const handleSelect = (trainNum: string) => {
    // If user passed a full name, extract numbers if present
    const cleanNum = trainNum.trim()
    const digitMatch = cleanNum.match(/\d{4,5}/)
    const finalNumber = digitMatch ? digitMatch[0] : cleanNum

    saveRecentSearch(finalNumber)
    try {
      localStorage.setItem("rg_last_tracked_train", finalNumber)
    } catch {}

    setIsOpen(false)
    if (onSelectTrain) {
      onSelectTrain(finalNumber)
    } else {
      router.push(`/track/${finalNumber}`)
    }
  }

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!combinedResults || combinedResults.length === 0) return

    if (e.key === "ArrowDown") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev < combinedResults.length - 1 ? prev + 1 : 0))
    } else if (e.key === "ArrowUp") {
      e.preventDefault()
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : combinedResults.length - 1))
    } else if (e.key === "Enter") {
      e.preventDefault()
      if (selectedIndex >= 0 && selectedIndex < combinedResults.length) {
        handleSelect(combinedResults[selectedIndex].trainNumber)
      } else if (combinedResults.length > 0) {
        handleSelect(combinedResults[0].trainNumber)
      }
    } else if (e.key === "Escape") {
      setIsOpen(false)
    }
  }

  return (
    <div ref={containerRef} className="relative w-full max-w-2xl mx-auto z-40">
      <div className="relative flex items-center bg-white rounded-full p-2 shadow-card border border-[#004449]/15 focus-within:border-[#483cff] focus-within:ring-2 focus-within:ring-[#483cff]/20 transition-all">
        <div className="pl-4 pr-2 text-[#004449]/40">
          <Search className="w-5 h-5" />
        </div>
        <input
          type="text"
          value={query}
          onFocus={() => setIsOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value)
            setIsOpen(true)
            setSelectedIndex(-1)
          }}
          onKeyDown={handleKeyDown}
          placeholder={placeholder}
          className="w-full bg-transparent py-3 pr-2 text-[#004449] placeholder-[#004449]/40 text-base outline-none font-medium"
        />

        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery("")
              setSelectedIndex(-1)
            }}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center mr-1 rounded-full hover:bg-gray-100 text-[#004449]/50 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        <button
          type="button"
          onClick={() => {
            if (combinedResults.length > 0) {
              handleSelect(combinedResults[0].trainNumber)
            } else if (query.trim()) {
              handleSelect(query.trim())
            }
          }}
          className="px-6 py-3 rounded-full bg-[#483cff] hover:bg-[#392de0] text-[#fffef0] font-bold text-sm tracking-wide flex items-center gap-2 transition-all shadow-sm shrink-0"
        >
          <span>Track</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Auto-suggest Dropdown */}
      {isOpen && (
        <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl border border-[#004449]/15 shadow-2xl overflow-hidden z-50 animate-in fade-in slide-in-from-top-2">
          {/* Recent searches row if query is empty */}
          {!query.trim() && recentSearches.length > 0 && (
            <div className="p-3 border-b border-[#004449]/10 bg-[#FAF8E8]/50">
              <div className="flex items-center justify-between px-2 mb-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#004449]/70 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#483cff]" /> Recently Tracked Trains
                </span>
                {!confirmClearRecents ? (
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      setConfirmClearRecents(true)
                    }}
                    className="text-[11px] font-bold text-[#004449]/60 hover:text-rose-600 transition-colors px-2 py-1"
                  >
                    Clear
                  </button>
                ) : (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setRecentSearches([])
                        setConfirmClearRecents(false)
                        try {
                          localStorage.removeItem("rg_recent_trains")
                        } catch {}
                      }}
                      className="text-[11px] font-bold text-rose-600 hover:underline px-1.5 py-0.5"
                    >
                      Confirm Clear
                    </button>
                    <button
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        setConfirmClearRecents(false)
                      }}
                      className="text-[11px] font-semibold text-[#004449]/60 hover:text-[#004449] px-1.5 py-0.5"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>
              <div className="flex flex-wrap gap-2 px-2">
                {recentSearches.map((rec) => (
                  <button
                    key={rec}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelect(rec)
                    }}
                    className="px-3 py-1 rounded-full bg-white border border-[#004449]/15 text-xs font-mono font-bold text-[#004449] hover:bg-[#d7ffc2] hover:border-[#004449]/30 transition-all flex items-center gap-1"
                  >
                    <span>#{rec}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Results count header when query exists */}
          {query.trim() && (
            <div className="px-4 py-2 bg-[#FAF8E8]/40 border-b border-[#004449]/10 flex items-center justify-between text-xs text-[#004449]/70 font-semibold">
              <span className="flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#483cff]" />
                {combinedResults.length} matching train{combinedResults.length === 1 ? "" : "s"} found
              </span>
              <span className="text-[11px] text-[#004449]/50 font-normal">
                Press Enter or click to track
              </span>
            </div>
          )}

          {/* Search results list */}
          <div className="max-h-80 overflow-y-auto divide-y divide-[#004449]/5">
            {combinedResults.length > 0 ? (
              combinedResults.map((item, idx) => {
                const isSelected = idx === selectedIndex

                return (
                  <button
                    key={item.trainNumber}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault()
                      handleSelect(item.trainNumber)
                    }}
                    onMouseEnter={() => setSelectedIndex(idx)}
                    className={`w-full text-left px-4 py-3 flex items-center justify-between cursor-pointer transition-colors ${
                      isSelected ? "bg-[#d7ffc2]/60 text-[#004449]" : "hover:bg-[#fffef0]"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#004449]/5 flex items-center justify-center text-[#483cff] shrink-0">
                        <Train className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono text-xs font-bold text-[#483cff] bg-indigo-50 px-2 py-0.5 rounded">
                            #{item.trainNumber}
                          </span>
                          <span className="font-bold text-sm text-[#004449] truncate">
                            {item.trainName}
                          </span>
                        </div>
                        <div className="text-xs text-[#004449]/65 truncate mt-0.5">
                          {item.originName} ({item.originCode}) → {item.destinationName} ({item.destinationCode})
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-2.5 text-xs shrink-0 pl-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          item.status === "ON_TIME"
                            ? "bg-[#d7ffc2] text-[#004449]"
                            : "bg-[#fef3c7] text-[#92400e]"
                        }`}
                      >
                        {item.status === "ON_TIME" ? "On Time" : `${item.delayMinutes}m Late`}
                      </span>
                      <CornerDownLeft className="w-3.5 h-3.5 text-[#004449]/40" />
                    </div>
                  </button>
                )
              })
            ) : query.trim() ? (
              <div className="p-6 text-center text-xs text-[#004449]/60 space-y-1">
                <p className="font-bold text-sm text-[#004449]">No trains found for &quot;{query}&quot;</p>
                <p className="text-[11px] text-[#004449]/50">
                  Try typing 12951 (Mumbai Rajdhani), 12002 (Bhopal Shatabdi), or 22436 (Vande Bharat).
                </p>
              </div>
            ) : (
              <div className="p-5 text-center text-xs text-[#004449]/60">
                Type train number or station name to see instant recommendations.
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
