"use client"

import { useQuery, keepPreviousData } from "@tanstack/react-query"
import { TrainDetail } from "@/lib/mock-provider"

interface TrainStatusResponse {
  data: TrainDetail
  meta?: {
    dataOrigin: "LIVE" | "MOCK"
    freshness: "FRESH" | "STALE" | "APPROXIMATE"
    dataUpdatedAt: string
  }
}

export function useTrainStatus(trainNumber: string) {
  return useQuery<TrainStatusResponse>({
    queryKey: ["train", trainNumber, "status"],
    queryFn: async () => {
      const res = await fetch(`/api/v1/trains/${encodeURIComponent(trainNumber)}/status`)
      if (!res.ok) {
        throw new Error("Failed to fetch train status")
      }
      return await res.json()
    },
    enabled: typeof window !== "undefined" && Boolean(trainNumber),
    refetchInterval: 60000, // Poll every 60s to respect provider rate limits (FR-007)
    refetchIntervalInBackground: false, // Pause polling when tab is hidden
    staleTime: 45000,
    placeholderData: keepPreviousData, // Keep last known data on refresh failure
    retry: 2,
    retryDelay: (attemptIndex) => Math.min(1000 * 2 ** attemptIndex, 10000),
  })
}
