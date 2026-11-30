"use client"

import { useQuery } from "@tanstack/react-query"

interface SearchTrainItem {
  id?: string
  train_number?: string
  trainNumber?: string
  train_name?: string
  trainName?: string
  origin_code?: string
  originCode?: string
  origin_name?: string
  originName?: string
  destination_code?: string
  destinationCode?: string
  destination_name?: string
  destinationName?: string
  status?: string
  delayMinutes?: number
  nextStation?: { name: string }
}

export function useTrainSearch(query: string) {
  return useQuery<SearchTrainItem[]>({
    queryKey: ["trains", "search", query],
    queryFn: async () => {
      const res = await fetch(`/api/v1/trains/search?q=${encodeURIComponent(query)}`)
      if (!res.ok) {
        throw new Error("Failed to search trains")
      }
      const json = await res.json()
      return json.data || []
    },
    enabled: typeof window !== "undefined",
    staleTime: 1000 * 60,
  })
}
