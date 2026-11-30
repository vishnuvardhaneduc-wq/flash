"use client"

import React, { useEffect, useRef, useState, useCallback } from "react"
import maplibregl from "maplibre-gl"
import "maplibre-gl/dist/maplibre-gl.css"
import { StationInfo } from "@/lib/mock-provider"
import { Navigation, Compass, Layers, Maximize2, RotateCw, Sparkles } from "lucide-react"

interface JourneyMapProps {
  trainNumber: string
  currentPosition: [number, number] // [lng, lat]
  stations: StationInfo[]
  speedKmh?: number
  progressPercentage?: number
  totalDistanceKm?: number
}

export function JourneyMap({
  trainNumber,
  currentPosition,
  stations,
  speedKmh = 100,
  progressPercentage = 50,
  totalDistanceKm = 1386,
}: JourneyMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<maplibregl.Map | null>(null)
  const markerRef = useRef<maplibregl.Marker | null>(null)
  const [is3D, setIs3D] = useState(true)
  const [isFollowMode, setIsFollowMode] = useState(true)
  const [mapError, setMapError] = useState(false)
  const latestDataRef = useRef({ currentPosition, stations, speedKmh })

  useEffect(() => {
    latestDataRef.current = { currentPosition, stations, speedKmh }
  }, [currentPosition, stations, speedKmh])

  // Recenter map on train
  const recenterOnTrain = useCallback(() => {
    if (!mapRef.current) return
    mapRef.current.flyTo({
      center: currentPosition,
      zoom: 7.5,
      pitch: is3D ? 35 : 0,
      essential: true,
      duration: 1500,
    })
    setIsFollowMode(true)
  }, [currentPosition, is3D])

  // Toggle 3D pitch
  const toggle3D = () => {
    if (!mapRef.current) return
    const nextPitch = is3D ? 0 : 45
    mapRef.current.easeTo({ pitch: nextPitch, duration: 800 })
    setIs3D(!is3D)
  }

  // Reset North
  const resetNorth = () => {
    if (!mapRef.current) return
    mapRef.current.easeTo({ bearing: 0, duration: 800 })
  }

  // Toggle fullscreen
  const toggleFullscreen = () => {
    if (!mapContainerRef.current) return
    if (!document.fullscreenElement) {
      mapContainerRef.current.requestFullscreen().catch(() => {})
    } else {
      document.exitFullscreen().catch(() => {})
    }
  }

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current || mapError) return

    // MapTiler Vector Basemap with OpenFreeMap fallback
    const maptilerKey = process.env.NEXT_PUBLIC_MAPTILER_KEY || ""
    const mapStyle = maptilerKey
      ? `https://api.maptiler.com/maps/streets-v2/style.json?key=${maptilerKey}`
      : "https://tiles.openfreemap.org/styles/liberty"

    let map: maplibregl.Map
    try {
      map = new maplibregl.Map({
        container: mapContainerRef.current,
        style: mapStyle,
        center: latestDataRef.current.currentPosition,
        zoom: 6.5,
        pitch: 35,
      })
    } catch {
      setMapError(true)
      return
    }

    map.on("error", (e) => {
      if (e?.error && String(e.error.message || "").toLowerCase().includes("webgl")) {
        setMapError(true)
      }
    })

    // Safely absorb any missing sprite icons to avoid console warnings
    map.on("styleimagemissing", (e) => {
      const id = e.id
      if (!map.hasImage(id)) {
        const canvas = document.createElement("canvas")
        canvas.width = 1
        canvas.height = 1
        const ctx = canvas.getContext("2d")
        if (ctx) {
          const imageData = ctx.getImageData(0, 0, 1, 1)
          map.addImage(id, imageData)
        }
      }
    })

    // Dragging disables follow mode
    map.on("dragstart", () => setIsFollowMode(false))

    map.on("load", () => {
      const { currentPosition: initPos, stations: initStations, speedKmh: initSpeed } =
        latestDataRef.current

      // Find current station index
      const currentStationIdx = initStations.findIndex((s) => s.status === "CURRENT")
      const splitIdx =
        currentStationIdx >= 0 ? currentStationIdx : Math.floor(initStations.length / 2)

      const completedCoords = initStations.slice(0, splitIdx + 1).map((s) => [s.lng, s.lat])
      // Bridge completed to current position
      completedCoords.push(initPos)

      const remainingCoords = [
        initPos,
        ...initStations.slice(splitIdx + 1).map((s) => [s.lng, s.lat]),
      ]

      // 1. Completed Route Source (Electric Iris #483cff)
      map.addSource("route-completed", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: {
            type: "LineString",
            coordinates: completedCoords,
          },
        },
      })

      map.addLayer({
        id: "route-completed-casing",
        type: "line",
        source: "route-completed",
        paint: {
          "line-color": "#002629",
          "line-width": 8,
          "line-opacity": 0.4,
        },
      })

      map.addLayer({
        id: "route-completed-line",
        type: "line",
        source: "route-completed",
        paint: {
          "line-color": "#483cff",
          "line-width": 4.5,
        },
      })

      // 2. Remaining Route Source (Dashed Deep Lagoon #004449)
      if (remainingCoords.length > 1) {
        map.addSource("route-remaining", {
          type: "geojson",
          data: {
            type: "Feature",
            properties: {},
            geometry: {
              type: "LineString",
              coordinates: remainingCoords,
            },
          },
        })

        map.addLayer({
          id: "route-remaining-line",
          type: "line",
          source: "route-remaining",
          paint: {
            "line-color": "#004449",
            "line-width": 3,
            "line-dasharray": [2, 2],
            "line-opacity": 0.7,
          },
        })
      }

      // 3. Station Markers
      initStations.forEach((st) => {
        const el = document.createElement("div")
        const isPassed = st.status === "PASSED"
        const isCurrent = st.status === "CURRENT"

        el.innerHTML = `
          <div style="
            width: ${isCurrent ? "18px" : "12px"};
            height: ${isCurrent ? "18px" : "12px"};
            border-radius: 50%;
            background: ${isPassed ? "#10b981" : isCurrent ? "#483cff" : "#fffef0"};
            border: ${isCurrent ? "3px solid #d7ffc2" : "2px solid #004449"};
            box-shadow: 0 2px 6px rgba(0,0,0,0.3);
            cursor: pointer;
            transition: transform 0.2s;
          " class="station-dot"></div>
        `

        const popup = new maplibregl.Popup({ offset: 14 }).setHTML(`
          <div style="font-family: sans-serif; padding: 6px 8px; color: #004449; min-width: 140px;">
            <div style="font-size: 10px; font-weight: 700; color: #483cff; text-transform: uppercase;">Station Halt #${st.sequence}</div>
            <strong style="font-size: 13px;">${st.name} (${st.code})</strong>
            <div style="font-size: 11px; color: #555; margin-top: 3px;">
              Arr: <strong>${st.scheduledArrival}</strong> | Dep: <strong>${st.scheduledDeparture}</strong>
            </div>
            <div style="font-size: 11px; font-weight: 600; color: #10b981; margin-top: 2px;">
              Platform ${st.platform} • ${st.distanceKm} km
            </div>
          </div>
        `)

        new maplibregl.Marker({ element: el })
          .setLngLat([st.lng, st.lat])
          .setPopup(popup)
          .addTo(map)
      })

      // 4. Live Train Marker with Lime Pulse
      const trainEl = document.createElement("div")
      trainEl.innerHTML = `
        <div style="
          width: 38px;
          height: 38px;
          background: #483cff;
          border: 3px solid #fffef0;
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          font-size: 17px;
          box-shadow: 0 4px 16px rgba(72,60,255,0.6);
          cursor: pointer;
        " class="train-marker-pulse">
          🚂
        </div>
      `

      const trainPopup = new maplibregl.Popup({ offset: 20 }).setHTML(`
        <div style="font-family: sans-serif; padding: 8px 10px; color: #004449; min-width: 160px;">
          <div style="display: flex; align-items: center; gap: 4px;">
            <span style="display: inline-block; width: 6px; height: 6px; border-radius: 50%; background: #0bff80;"></span>
            <span style="font-size: 10px; font-weight: 800; color: #483cff; letter-spacing: 0.5px;">GPS INFERRED • LIVE</span>
          </div>
          <div style="font-size: 14px; font-weight: 800; margin-top: 2px;">Train #${trainNumber}</div>
          <div style="font-size: 12px; font-weight: 700; color: #004449; margin-top: 4px;">
            Speed: <span style="color: #483cff;">${initSpeed} km/h</span>
          </div>
        </div>
      `)

      markerRef.current = new maplibregl.Marker({ element: trainEl })
        .setLngLat(initPos)
        .setPopup(trainPopup)
        .addTo(map)
    })

    mapRef.current = map

    return () => {
      mapRef.current = null
      markerRef.current = null
      try {
        map.stop()
      } catch {}
      // Defer WebGL teardown so Next.js route transition is never blocked
      setTimeout(() => {
        try {
          map.remove()
        } catch {}
      }, 0)
    }
  }, [trainNumber, mapError])

  // Update marker position and route GeoJSON sources without recreating the map
  useEffect(() => {
    if (markerRef.current) {
      markerRef.current.setLngLat(currentPosition)
    }
    const map = mapRef.current
    if (map && map.isStyleLoaded()) {
      const currentStationIdx = stations.findIndex((s) => s.status === "CURRENT")
      const splitIdx =
        currentStationIdx >= 0 ? currentStationIdx : Math.floor(stations.length / 2)

      const completedCoords = stations.slice(0, splitIdx + 1).map((s) => [s.lng, s.lat])
      completedCoords.push(currentPosition)
      const completedSrc = map.getSource("route-completed") as maplibregl.GeoJSONSource | undefined
      if (completedSrc) {
        completedSrc.setData({
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: completedCoords },
        })
      }

      const remainingCoords = [
        currentPosition,
        ...stations.slice(splitIdx + 1).map((s) => [s.lng, s.lat]),
      ]
      const remainingSrc = map.getSource("route-remaining") as maplibregl.GeoJSONSource | undefined
      if (remainingSrc && remainingCoords.length > 1) {
        remainingSrc.setData({
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: remainingCoords },
        })
      }
    }
    if (isFollowMode && mapRef.current) {
      mapRef.current.easeTo({ center: currentPosition, duration: 1000 })
    }
  }, [currentPosition, stations, isFollowMode])

  const completedKm = Math.round((totalDistanceKm * progressPercentage) / 100)

  if (mapError) {
    const origin = stations[0]
    const dest = stations[stations.length - 1]
    return (
      <div className="relative w-full h-[460px] sm:h-[540px] lg:h-[620px] rounded-[24px] overflow-hidden shadow-card border border-[#004449]/15 bg-[#FAF8E8] flex flex-col items-center justify-center p-6 text-center space-y-4">
        <div className="w-12 h-12 rounded-full bg-[#d7ffc2] text-[#004449] flex items-center justify-center">
          <Navigation className="w-6 h-6 text-[#483cff]" />
        </div>
        <div className="space-y-1 max-w-md">
          <h3 className="text-base font-extrabold text-[#004449]">Interactive Map Unavailable</h3>
          <p className="text-xs text-[#004449]/75">
            {origin?.name} ({origin?.code}) ➔ {dest?.name} ({dest?.code}) •{" "}
            <strong>{progressPercentage}%</strong> of {totalDistanceKm} km completed ({speedKmh} km/h).
          </p>
        </div>
        <button
          type="button"
          onClick={() => setMapError(false)}
          className="px-5 py-2.5 rounded-full bg-[#483cff] text-white text-xs font-bold hover:bg-[#392de0] transition-colors min-h-[44px]"
        >
          Retry Map
        </button>
      </div>
    )
  }

  return (
    <div
      ref={mapContainerRef}
      className="relative w-full h-[460px] sm:h-[540px] lg:h-[620px] rounded-[24px] overflow-hidden shadow-card border border-[#004449]/15 select-none"
    >
      {/* Top-Left In-Map Overview Card */}
      <div className="absolute top-4 left-4 z-10 max-w-xs sm:max-w-sm bg-[#fffef0]/95 backdrop-blur-md p-4 rounded-[24px] border border-[#004449]/15 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <span className="text-[11px] text-[#004449]/70 uppercase tracking-wider font-extrabold flex items-center gap-1">
            <Sparkles className="w-3 h-3 text-[#483cff]" /> Corridor Radar
          </span>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#d7ffc2] text-[#004449] text-[11px] font-bold border border-[#004449]/15">
            <span className="h-1.5 w-1.5 rounded-full bg-[#004449] animate-pulse" />
            Green Corridor
          </span>
        </div>
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-2xl font-extrabold text-[#004449]">{completedKm}</span>
            <span className="text-xs font-bold text-[#004449]/60"> / {totalDistanceKm} km</span>
          </div>
          <span className="text-xs font-extrabold text-[#483cff]">{progressPercentage}% Complete</span>
        </div>
        <div className="w-full bg-[#FAF8E8] h-2 rounded-full mt-2 overflow-hidden border border-[#004449]/10">
          <div
            className="bg-[#483cff] h-full rounded-full transition-all duration-700"
            style={{ width: `${progressPercentage}%` }}
          />
        </div>
      </div>

      {/* Map Command Stack (Right Side Controls) */}
      <div className="absolute top-4 right-4 z-10 flex flex-col items-center gap-2">
        <button
          onClick={toggle3D}
          type="button"
          title="Toggle 3D View"
          className="w-9 h-9 rounded-full bg-[#fffef0]/95 backdrop-blur-md border border-[#004449]/15 shadow-sm flex items-center justify-center text-[#004449] hover:bg-[#d7ffc2] font-mono text-[11px] font-bold transition-all"
        >
          {is3D ? "3D" : "2D"}
        </button>

        <button
          onClick={resetNorth}
          type="button"
          title="Reset North"
          className="w-9 h-9 rounded-full bg-[#fffef0]/95 backdrop-blur-md border border-[#004449]/15 shadow-sm flex items-center justify-center text-[#004449] hover:bg-[#d7ffc2] transition-all"
        >
          <Compass className="w-4 h-4" />
        </button>

        <button
          onClick={recenterOnTrain}
          type="button"
          title="Auto-center on Train"
          className={`px-3 h-9 rounded-full border shadow-sm flex items-center gap-1.5 text-xs font-bold transition-all ${
            isFollowMode
              ? "bg-[#d7ffc2] border-[#004449]/20 text-[#004449]"
              : "bg-[#fffef0] border-[#004449]/15 text-[#004449]/70 hover:bg-[#d7ffc2]"
          }`}
        >
          <span className="h-2 w-2 rounded-full bg-[#0bff80] border border-[#004449]" />
          <span>Track</span>
        </button>

        <button
          onClick={toggleFullscreen}
          type="button"
          title="Toggle Fullscreen"
          className="w-9 h-9 rounded-full bg-[#fffef0]/95 backdrop-blur-md border border-[#004449]/15 shadow-sm flex items-center justify-center text-[#004449] hover:bg-[#d7ffc2] transition-all"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>

      {/* Bottom Telemetry HUD Bar */}
      <div className="absolute bottom-4 left-4 right-4 z-10">
        <div className="bg-[#004449]/95 backdrop-blur-md text-white px-4 py-3 rounded-[24px] border border-[#d7ffc2]/20 shadow-xl flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 rounded-full bg-[#d7ffc2] flex items-center justify-center text-[#004449] shrink-0">
              <Navigation className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-[#d7ffc2] font-bold uppercase tracking-wider">
                Precision Telemetry
              </div>
              <div className="text-xs font-semibold flex items-center gap-1.5">
                <span>GPS Lock: High Precision</span>
                <span className="text-[#d7ffc2]/60">•</span>
                <span className="text-[#0bff80] font-bold">{speedKmh} km/h</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs font-bold">
            <span className="px-2.5 py-1 rounded-full bg-white/10 text-white/90">
              Signal: <strong className="text-[#0bff80]">Double Green</strong>
            </span>
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full bg-white/10 text-white/90 font-mono text-[11px]">
              25 kV OHE Normal
            </span>
          </div>
        </div>
      </div>
    </div>
  )
}
export default JourneyMap
