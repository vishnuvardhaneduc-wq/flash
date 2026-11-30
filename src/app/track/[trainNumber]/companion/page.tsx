"use client"

import React, { useState, useEffect, useMemo } from "react"
import Link from "next/link"
import { notFound, useParams } from "next/navigation"
import { getMockTrainByNumber } from "@/lib/mock-provider"
import { useTrainStatus } from "@/hooks/useTrainStatus"
import { useCorridorWeather } from "@/hooks/useCorridorWeather"
import { DemoDataBanner } from "@/components/train/DemoDataBanner"
import { ErrorBoundary } from "@/components/ui/ErrorBoundary"
import {
  Compass,
  ArrowLeft,
  Sun,
  Cloud,
  CloudRain,
  CloudLightning,
  Wind,
  Droplets,
  Mountain,
  Landmark,
  Radio,
  Sparkles,
  Thermometer,
  ShieldAlert,
} from "lucide-react"

export default function CompanionPage() {
  const routeParams = useParams()
  const trainNumber = (routeParams?.trainNumber as string) || "12951"
  const { data: statusResponse, isLoading: isTrainLoading } = useTrainStatus(trainNumber)
  const fallbackTrain = getMockTrainByNumber(trainNumber)
  const train = statusResponse?.data || fallbackTrain

  const [mounted, setMounted] = useState(false)
  useEffect(() => {
    setMounted(true)
  }, [])

  // Collect key stations for real-time weather query
  const weatherTargets = useMemo(() => {
    if (!train) return []
    const targets: {
      code: string
      name: string
      lat: number
      lng: number
      role: "CURRENT" | "NEXT" | "DESTINATION"
    }[] = []

    if (train.currentStation) {
      targets.push({
        code: train.currentStation.code,
        name: train.currentStation.name,
        lat: train.currentStation.lat,
        lng: train.currentStation.lng,
        role: "CURRENT",
      })
    }

    if (train.nextStation && !targets.some((t) => t.code === train.nextStation?.code)) {
      targets.push({
        code: train.nextStation.code,
        name: train.nextStation.name,
        lat: train.nextStation.lat,
        lng: train.nextStation.lng,
        role: "NEXT",
      })
    }

    // Destination station
    const destStn = train.stations[train.stations.length - 1]
    if (destStn && !targets.some((t) => t.code === destStn.code)) {
      targets.push({
        code: destStn.code,
        name: destStn.name,
        lat: destStn.lat,
        lng: destStn.lng,
        role: "DESTINATION",
      })
    }

    return targets
  }, [train])

  // Sample up to 5 evenly spaced route stations for Rain Along Route (FR-029)
  const rainSampleTargets = useMemo(() => {
    if (!train || train.stations.length === 0) return []
    const total = train.stations.length
    const step = Math.max(1, Math.floor(total / 5))
    const sampled = []
    for (let i = 0; i < total && sampled.length < 5; i += step) {
      const st = train.stations[i]
      sampled.push({
        code: st.code,
        name: st.name,
        lat: st.lat,
        lng: st.lng,
        role: "DESTINATION" as const,
      })
    }
    return sampled
  }, [train])

  const { data: rainSampleWeather, isLoading: isRainLoading } = useCorridorWeather(rainSampleTargets)

  const corridorProfile = useMemo(() => {
    if (train?.trainNumber === "22436" || train?.trainName?.toLowerCase().includes("vande bharat")) {
      return {
        terrainDesc:
          "This semi-high-speed corridor traverses the vast Indo-Gangetic alluvial plains, crossing the fertile basins of the Yamuna and Ganga rivers before reaching the holy city of Varanasi. The elevation profile remains gentle (150m–220m ASL), permitting continuous 130–160 km/h operational speeds.",
        terrainType: "Indo-Gangetic Alluvial Plains & River Basins",
        heritageDesc:
          "Connecting the national capital directly to Kashi (Varanasi), one of the world's oldest continually inhabited cities. Traverses major historical hubs such as Kanpur Central and Prayagraj Junction (the Triveni Sangam confluence) powered by modern Train 18 distributed traction.",
        corridorClass: "Northern & North Central High-Speed Spine",
      }
    }

    if (train?.trainNumber === "17210" || train?.trainName?.toLowerCase().includes("seshadri")) {
      return {
        terrainDesc:
          "Traverses the scenic Eastern Ghats foothills, coastal Andhra Coromandel plains, and the Godavari-Krishna river deltas before climbing into the Mysore Plateau basin around Bengaluru (elevation rising from 10m to ~900m ASL).",
        terrainType: "Coromandel Coastal Plain & Eastern Deccan Plateau",
        heritageDesc:
          "Named after the holy Seshadri Hills of Tirupati (the sacred abode of Lord Venkateswara). An iconic express route connecting Andhra's agricultural delta heartland with sacred pilgrimage centers and Karnataka's tech capital.",
        corridorClass: "South Central & Southern Railway Sacred Trunk",
      }
    }

    if (train?.trainNumber === "12002" || train?.trainName?.toLowerCase().includes("shatabdi")) {
      return {
        terrainDesc:
          "Crosses the Yamuna and Chambal ravines before ascending through the rugged Vindhyan rock formations onto the fertile Malwa plateau of Central India. Elevation ascends from 215m ASL at New Delhi to over 520m ASL at Bhopal.",
        terrainType: "Chambal Ravines & Vindhya-Malwa Plateau",
        heritageDesc:
          "India's premier Shatabdi corridor, inaugurated in 1988 to commemorate the birth centenary of Jawaharlal Nehru. Links the iconic Taj city of Agra and historic fort city of Gwalior to the City of Lakes (Bhopal).",
        corridorClass: "North Central & West Central High-Speed Trunk",
      }
    }

    // Default: Mumbai Rajdhani (12951) or general
    return {
      terrainDesc:
        "This train traverses through the Gangetic and Malwa alluvial belts before descending through the Western Ghats toward the coastal plains. Elevation peaks near the central plateau (~510m ASL) before a steady coastal descent into the Konkan basin.",
      terrainType: "Semi-Arid Plateau & Coastal Alluvium",
      heritageDesc:
        "Tracing one of India's oldest electrified superfast trunk routes connecting national capital power centers to western financial corridors. Built with continuous automatic block signaling and dual-pantograph AC traction.",
      corridorClass: "Indian Railways Golden Quadrilateral Route",
    }
  }, [train])

  const { data: weatherData, isLoading: isWeatherLoading } = useCorridorWeather(weatherTargets)

  if ((!mounted && !train) || (isTrainLoading && !train)) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center py-32 px-4 gap-4 bg-[#fffef0]">
        <div className="w-14 h-14 rounded-full bg-[#d7ffc2] flex items-center justify-center text-[#004449]">
          <Compass className="w-7 h-7 text-[#483cff] animate-pulse" />
        </div>
        <div className="text-center space-y-1">
          <h2 className="text-lg font-extrabold text-[#004449]">
            Loading Weather Companion
          </h2>
          <p className="text-xs text-[#004449]/70">
            Gathering meteorological telemetry for #{trainNumber}...
          </p>
        </div>
      </div>
    )
  }

  if (!train) return notFound()

  const getWeatherIcon = (condition: string, weatherCode: number) => {
    if (weatherCode >= 95) return <CloudLightning className="w-8 h-8 text-amber-500 animate-pulse" />
    if (weatherCode >= 50 && weatherCode <= 82) return <CloudRain className="w-8 h-8 text-[#483cff]" />
    if (weatherCode >= 1 && weatherCode <= 3) return <Cloud className="w-8 h-8 text-blue-400" />
    return <Sun className="w-8 h-8 text-[#f59e0b]" />
  }

  // Check if any station has rain
  const hasRainAlongRoute = weatherData
    ? Object.values(weatherData).some((w) => w.precipitationMm > 0 || (w.weatherCode >= 50 && w.weatherCode <= 82))
    : false

  return (
    <div className="flex-1 flex flex-col bg-[#fffef0]">
      <DemoDataBanner
        trainNumber={train.trainNumber}
        observedAt={train.observedAt}
        dataOrigin={train.dataOrigin}
        freshness={statusResponse?.meta?.freshness}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <Link
            href={`/track/${train.trainNumber}`}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white border border-[#004449]/15 text-xs font-bold text-[#004449] hover:bg-[#d7ffc2] transition-colors shadow-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Live Tracking</span>
          </Link>

          <div className="inline-flex items-center gap-1.5 text-xs text-[#004449]/70 font-mono">
            <Radio className="w-3.5 h-3.5 text-[#483cff] animate-pulse" />
            <span>Open-Meteo Satellite Feed Active</span>
          </div>
        </div>

        {/* Title Header */}
        <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004449]/10 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#d7ffc2] text-[#004449] text-xs font-bold">
              <Compass className="w-3.5 h-3.5 text-[#004449]" />
              <span>Smart Travel Companion • #{train.trainNumber}</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black text-[#004449] tracking-tight">
              {train.trainName}
            </h1>
            <p className="text-xs sm:text-sm text-[#004449]/70">
              Live meteorological telemetry, rain corridors, and geographic discovery along the route.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <div className="px-4 py-2.5 rounded-2xl bg-[#FAF8E8] border border-[#004449]/10 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#004449]/60 block">Route Distance</span>
              <span className="font-extrabold text-base text-[#004449]">{train.totalDistanceKm} km</span>
            </div>
            <div className="px-4 py-2.5 rounded-2xl bg-[#d7ffc2]/50 border border-[#004449]/10 text-right">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[#004449]/60 block">Corridor Weather</span>
              <span className="font-extrabold text-base text-[#004449]">
                {hasRainAlongRoute ? "Rain Reported" : "Fair Conditions"}
              </span>
            </div>
          </div>
        </div>

        {/* Weather Alert Banner if rain detected */}
        {hasRainAlongRoute && (
          <div className="p-4 rounded-2xl bg-blue-50 border border-blue-200 flex items-center gap-3 text-blue-900 animate-in fade-in">
            <div className="w-8 h-8 rounded-full bg-blue-200 flex items-center justify-center text-blue-800 shrink-0">
              <CloudRain className="w-4 h-4" />
            </div>
            <div className="text-xs">
              <strong className="font-bold">Precipitation Alert:</strong> Light rain or drizzle is currently detected at upcoming corridor stations. Speeds and visibility remain within safe operating parameters.
            </div>
          </div>
        )}

        {/* Live Weather Along Key Corridor Stations */}
        <ErrorBoundary fallbackTitle="Weather telemetry temporarily unavailable">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004449]/10 shadow-sm space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-full bg-[#fef3c7] flex items-center justify-center text-amber-600">
                <Sun className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-lg font-extrabold text-[#004449]">Live Station Micro-Climates</h2>
                <p className="text-xs text-[#004449]/60">Real-time telemetry via Open-Meteo High-Resolution Models</p>
              </div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-[#d7ffc2] text-[#004449]">
              Live 15m Sync
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {weatherTargets.map((target) => {
              const weather = weatherData?.[target.code]
              const isCurrent = target.role === "CURRENT"

              return (
                <div
                  key={`${target.role}-${target.code}`}
                  className={`rounded-2xl p-5 border transition-all ${
                    isCurrent
                      ? "bg-[#FAF8E8] border-[#483cff]/40 ring-1 ring-[#483cff]/20 shadow-sm"
                      : "bg-[#fffef0] border-[#004449]/10 hover:border-[#004449]/20"
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white border border-[#004449]/10 text-[#004449]">
                        {target.role === "CURRENT"
                          ? "Current Location"
                          : target.role === "NEXT"
                          ? "Next Stop"
                          : "Destination"}
                      </span>
                      <h3 className="font-bold text-base text-[#004449] mt-2">
                        {target.name}
                      </h3>
                      <span className="font-mono text-xs text-[#004449]/50">
                        STN #{target.code}
                      </span>
                    </div>

                    <div className="p-2 rounded-2xl bg-white border border-[#004449]/10 shadow-sm">
                      {isWeatherLoading || !weather ? (
                        <div className="w-8 h-8 rounded-full bg-gray-100 animate-pulse" />
                      ) : (
                        getWeatherIcon(weather.conditionText, weather.weatherCode)
                      )}
                    </div>
                  </div>

                  {isWeatherLoading || !weather ? (
                    <div className="py-6 space-y-2">
                      <div className="h-8 bg-gray-200 rounded w-20 animate-pulse" />
                      <div className="h-4 bg-gray-100 rounded w-32 animate-pulse" />
                    </div>
                  ) : (
                    <div className="mt-4 space-y-3">
                      <div className="flex items-baseline gap-2">
                        <span className="text-3xl font-black text-[#004449]">
                          {weather.temperatureC}°C
                        </span>
                        <span className="text-xs text-[#004449]/60 font-semibold">
                          Feels like {weather.apparentTempC}°C
                        </span>
                      </div>

                      <div className="text-xs font-bold text-[#004449]">
                        {weather.conditionText}
                      </div>

                      <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[#004449]/10 text-xs text-[#004449]/70">
                        <div className="flex items-center gap-1.5">
                          <Droplets className="w-3.5 h-3.5 text-blue-500" />
                          <span>{weather.humidityPercent}% Humidity</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Wind className="w-3.5 h-3.5 text-teal-600" />
                          <span>{weather.windSpeedKmh} km/h Wind</span>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        </div>
        </ErrorBoundary>

        {/* Rain Along Route (Sampled Checkpoints — FR-029) */}
        {rainSampleTargets.length > 0 && (
          <ErrorBoundary fallbackTitle="Rain corridor strip unavailable">
            <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004449]/10 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <h2 className="text-lg font-extrabold text-[#004449] flex items-center gap-2">
                    <CloudRain className="w-5 h-5 text-[#483cff]" />
                    <span>Rain Along Route</span>
                  </h2>
                  <p className="text-xs text-[#004449]/65 mt-0.5">
                    Sampled corridor checkpoints (discrete station checks, not continuous radar coverage).
                  </p>
                </div>
                <span className="text-[11px] font-bold px-3 py-1 rounded-full bg-[#FAF8E8] border border-[#004449]/10 text-[#004449] self-start sm:self-auto">
                  {rainSampleTargets.length} Sampled Checkpoints
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
                {rainSampleTargets.map((st) => {
                  const w = rainSampleWeather?.[st.code]
                  const isRain = w ? w.precipitationMm > 0 || (w.weatherCode >= 50 && w.weatherCode <= 82) : false
                  return (
                    <div
                      key={`rain-${st.code}`}
                      className={`p-3.5 rounded-2xl border text-xs space-y-1.5 ${
                        isRain
                          ? "bg-blue-50 border-blue-200 text-blue-950"
                          : "bg-[#FAF8E8] border-[#004449]/10 text-[#004449]"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#483cff]">{st.code}</span>
                        {isRain ? (
                          <CloudRain className="w-4 h-4 text-blue-600" />
                        ) : (
                          <Sun className="w-4 h-4 text-amber-500" />
                        )}
                      </div>
                      <div className="font-bold truncate">{st.name}</div>
                      {isRainLoading || !w ? (
                        <div className="h-4 w-16 bg-gray-200 rounded animate-pulse" />
                      ) : (
                        <div className="text-[11px] opacity-80">
                          {w.temperatureC}°C • {isRain ? `${w.precipitationMm}mm rain` : w.conditionText}
                        </div>
                      )}
                    </div>
                  )
                })}
              </div>
            </div>
          </ErrorBoundary>
        )}

        {/* Route Geography & Terrain Section */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004449]/10 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#d7ffc2] flex items-center justify-center text-[#004449]">
                <Mountain className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#004449]">Geographical Terrain & Elevation</h3>
                <span className="text-xs text-[#004449]/60">Physical Corridor Profiles</span>
              </div>
            </div>
            <p className="text-sm text-[#004449]/80 leading-relaxed">
              {corridorProfile.terrainDesc}
            </p>
            <div className="p-3.5 rounded-2xl bg-[#FAF8E8] border border-[#004449]/10 flex items-center justify-between text-xs">
              <span className="text-[#004449]/70 font-semibold">Terrain Type</span>
              <span className="font-extrabold text-[#004449]">{corridorProfile.terrainType}</span>
            </div>
          </div>

          <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#004449]/10 shadow-sm space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#483cff]/10 flex items-center justify-center text-[#483cff]">
                <Landmark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-extrabold text-base text-[#004449]">Corridor Heritage & Culture</h3>
                <span className="text-xs text-[#004449]/60">Historical Milestones</span>
              </div>
            </div>
            <p className="text-sm text-[#004449]/80 leading-relaxed">
              {corridorProfile.heritageDesc}
            </p>
            <div className="p-3.5 rounded-2xl bg-[#FAF8E8] border border-[#004449]/10 flex items-center justify-between text-xs">
              <span className="text-[#004449]/70 font-semibold">Corridor Class</span>
              <span className="font-extrabold text-[#004449]">{corridorProfile.corridorClass}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
