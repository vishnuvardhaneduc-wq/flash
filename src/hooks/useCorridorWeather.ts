"use client"

import { useQuery } from "@tanstack/react-query"
import { StationWeather } from "@/lib/weather-service"

interface StationTarget {
  code: string
  name: string
  lat: number
  lng: number
  role: "CURRENT" | "NEXT" | "DESTINATION" | "ORIGIN"
}

export function useCorridorWeather(targets: StationTarget[]) {
  return useQuery<Record<string, StationWeather>>({
    queryKey: ["corridor-weather", targets.map((t) => t.code).join(",")],
    queryFn: async () => {
      const results: Record<string, StationWeather> = {}

      await Promise.all(
        targets.map(async (t) => {
          try {
            const res = await fetch(
              `/api/v1/weather?code=${encodeURIComponent(t.code)}&name=${encodeURIComponent(
                t.name
              )}&lat=${t.lat}&lng=${t.lng}`
            )
            const json = await res.json()
            if (json.success && json.data) {
              results[t.code] = json.data
            }
          } catch (e) {
            console.warn(`[Weather] Failed to fetch weather for ${t.code}:`, e)
          }
        })
      )

      return results
    },
    staleTime: 1000 * 60 * 15, // 15 mins cache
    enabled: targets.length > 0 && typeof window !== "undefined",
  })
}
