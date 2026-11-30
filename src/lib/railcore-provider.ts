import { TrainDetail, StationInfo } from "./mock-provider"
import { RedisCache } from "./redis-cache"

interface RailCoreSearchTrain {
  train_number: string
  train_name: string
  display_name: string
  source_station_code: string
  destination_station_code: string
  train_type: string
}

interface RailCoreLiveStation {
  station_code: string
  station_name: string
  scheduled_arrival?: string
  scheduled_departure?: string
  actual_arrival?: string
  actual_departure?: string
  delay_arrival_minutes?: number
  delay_departure_minutes?: number
  halt_minutes?: number
  distance_km: number
  platform_number?: string
  latitude: number
  longitude: number
  has_arrived: boolean
  has_departed: boolean
  travelled: boolean
  sequence: number
  stop_type: string
}

interface RailCoreLiveResponse {
  success: boolean
  data: {
    train_number: string
    train_name: string
    status: string
    current_station_code: string
    current_station_name: string
    delay_minutes: number
    status_text: string
    progress_percent: number
    latitude: number
    longitude: number
    speed_kmph: number
    total_distance_km: number
    distance_covered_km: number
    source_station_code: string
    destination_station_code: string
    stations: RailCoreLiveStation[]
    last_reported_at: string
  }
}

export class RailCoreProvider {
  private static baseUrl = "https://ir.railcore.tech/v1"

  private static getApiKey(): string {
    return process.env.RAILCORE_API_KEY || ""
  }

  // 1. Search any train across Indian Railways
  static async searchTrains(query: string): Promise<Array<{
    trainNumber: string
    trainName: string
    originCode: string
    originName?: string
    destinationCode: string
    destinationName?: string
    status: "ON_TIME" | "DELAYED"
    delayMinutes: number
  }>> {
    const q = query.trim().toLowerCase()
    if (!q) return []

    // Check Redis cache first
    const cacheKey = `rc_search:${q}`
    const lastSearchKey = `rc_search_last:${q}`
    const cached = await RedisCache.get<any[]>(cacheKey)
    if (cached) return cached

    const apiKey = this.getApiKey()
    if (!apiKey) return []

    try {
      const url = `${this.baseUrl}/trains/search?q=${encodeURIComponent(q)}`
      const res = await fetch(url, {
        headers: {
          "X-RailCore-Key": apiKey,
        },
        next: { revalidate: 3600 }, // 1 hour cache
      })

      if (!res.ok) {
        console.warn(`[RailCore] Search returned ${res.status}`)
        const staleSearch = await RedisCache.get<any[]>(lastSearchKey)
        return staleSearch || []
      }

      const json = await res.json()
      if (!json.success || !json.data?.results) return []

      const mapped = json.data.results.map((t: RailCoreSearchTrain) => ({
        trainNumber: t.train_number,
        trainName: t.train_name,
        originCode: t.source_station_code,
        destinationCode: t.destination_station_code,
        status: "ON_TIME" as const,
        delayMinutes: 0,
      }))

      // Cache search results in Redis for 30 minutes + 24h stale backup
      await RedisCache.set(cacheKey, mapped, 1800)
      await RedisCache.set(lastSearchKey, mapped, 86400)
      return mapped
    } catch (err) {
      console.warn("[RailCore] Search error:", err)
      const staleSearch = await RedisCache.get<any[]>(lastSearchKey)
      return staleSearch || []
    }
  }

  // 2. Fetch live running status for any train
  static async getLiveStatus(trainNumber: string): Promise<TrainDetail | null> {
    const num = trainNumber.trim()
    if (!num) return null

    // Check Redis cache first (TTL 120s)
    const cacheKey = `rc_live:${num}`
    const lastLiveKey = `rc_live_last:${num}`
    const cached = await RedisCache.get<TrainDetail>(cacheKey)
    if (cached) return cached

    const apiKey = this.getApiKey()
    if (!apiKey) {
      return await RedisCache.get<TrainDetail>(lastLiveKey)
    }

    try {
      const url = `${this.baseUrl}/trains/${encodeURIComponent(num)}/live`
      const res = await fetch(url, {
        headers: {
          "X-RailCore-Key": apiKey,
        },
        cache: "no-store",
      })

      if (!res.ok) {
        console.warn(`[RailCore] Live status returned ${res.status}, checking last-known live snapshot`)
        return await RedisCache.get<TrainDetail>(lastLiveKey)
      }

      const json: RailCoreLiveResponse = await res.json()
      if (!json.success || !json.data) return null

      const d = json.data

      // Map stations
      const mappedStations: StationInfo[] = (d.stations || []).map((s, idx) => {
        const isCurrent = s.station_code === d.current_station_code
        const stStatus = isCurrent
          ? "CURRENT"
          : s.has_departed || s.travelled
          ? "PASSED"
          : "UPCOMING"

        // Format times from ISO strings if present
        const formatTime = (iso?: string) => {
          if (!iso) return "--"
          if (iso.includes("T")) {
            return iso.split("T")[1].substring(0, 5)
          }
          return iso
        }

        return {
          code: s.station_code,
          name: s.station_name,
          sequence: s.sequence || idx + 1,
          scheduledArrival: formatTime(s.scheduled_arrival),
          scheduledDeparture: formatTime(s.scheduled_departure),
          actualArrival: formatTime(s.actual_arrival || s.scheduled_arrival),
          actualDeparture: formatTime(s.actual_departure || s.scheduled_departure),
          distanceKm: s.distance_km || 0,
          lat: s.latitude,
          lng: s.longitude,
          platform: s.platform_number || "1",
          status: stStatus,
        }
      })

      const currentStation =
        mappedStations.find((s) => s.code === d.current_station_code) ||
        mappedStations[0] || {
          code: d.current_station_code || "CURR",
          name: d.current_station_name || "En Route",
          sequence: 1,
          scheduledArrival: "--",
          scheduledDeparture: "--",
          distanceKm: d.distance_covered_km || 0,
          lat: d.latitude || 20.5937,
          lng: d.longitude || 78.9629,
          platform: "1",
          status: "CURRENT" as const,
        }

      const nextStation =
        mappedStations.find((s) => s.sequence > currentStation.sequence) || null

      const originStn = mappedStations[0]
      const destStn = mappedStations[mappedStations.length - 1]

      const trainDetail: TrainDetail = {
        trainNumber: d.train_number,
        trainName: d.train_name,
        originCode: d.source_station_code || originStn?.code || "SRC",
        originName: originStn?.name || d.source_station_code || "Origin",
        destinationCode: d.destination_station_code || destStn?.code || "DEST",
        destinationName: destStn?.name || d.destination_station_code || "Destination",
        totalDistanceKm: d.total_distance_km || 1000,
        durationHours: Math.round(((d.total_distance_km || 1000) / 65) * 10) / 10,
        status: d.delay_minutes > 10 ? "DELAYED" : "ON_TIME",
        delayMinutes: d.delay_minutes || 0,
        currentPosition: [
          d.longitude || currentStation.lng,
          d.latitude || currentStation.lat,
        ],
        speedKmh: d.speed_kmph || 0,
        progressPercentage: d.progress_percent || 0,
        stations: mappedStations,
        currentStation,
        nextStation,
        dataOrigin: "LIVE" as any,
        observedAt: d.last_reported_at || new Date().toISOString(),
      }

      // Cache live status in Redis for 120s + 24h last-known live fallback
      await RedisCache.set(cacheKey, trainDetail, 120)
      await RedisCache.set(lastLiveKey, trainDetail, 86400)
      return trainDetail
    } catch (err) {
      console.warn("[RailCore] Live fetch error:", err)
      return await RedisCache.get<TrainDetail>(lastLiveKey)
    }
  }
}
