export interface StationWeather {
  stationCode: string
  stationName: string
  temperatureC: number
  apparentTempC: number
  humidityPercent: number
  windSpeedKmh: number
  precipitationMm: number
  conditionText: string
  weatherCode: number
  isDay: boolean
  observedAt: string
  provider: "OPENWEATHER" | "OPEN_METEO" | "FALLBACK"
}

// WMO Weather Interpretation Codes (WW)
export function interpretWeatherCode(code: number): { text: string; iconType: "sun" | "cloud" | "rain" | "fog" | "storm" } {
  if (code === 0) return { text: "Clear Sky", iconType: "sun" }
  if (code === 1 || code === 2) return { text: "Partly Cloudy", iconType: "cloud" }
  if (code === 3) return { text: "Overcast", iconType: "cloud" }
  if (code >= 45 && code <= 48) return { text: "Foggy / Mist", iconType: "fog" }
  if (code >= 51 && code <= 55) return { text: "Light Drizzle", iconType: "rain" }
  if (code >= 61 && code <= 67) return { text: "Rain", iconType: "rain" }
  if (code >= 80 && code <= 82) return { text: "Rain Showers", iconType: "rain" }
  if (code >= 95) return { text: "Thunderstorm", iconType: "storm" }
  return { text: "Pleasant", iconType: "sun" }
}

export async function fetchStationWeather(
  stationCode: string,
  stationName: string,
  lat: number,
  lng: number
): Promise<StationWeather> {
  const openWeatherKey = process.env.OPENWEATHER_API_KEY

  // Strategy 1: Try OpenWeather if key is available
  if (openWeatherKey) {
    try {
      const owUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lng}&appid=${openWeatherKey}&units=metric`
      const owRes = await fetch(owUrl, { next: { revalidate: 900 } })
      if (owRes.ok) {
        const data = await owRes.json()
        const cond = data.weather?.[0]?.main || "Clear"
        const desc = data.weather?.[0]?.description || "Clear skies"

        return {
          stationCode,
          stationName,
          temperatureC: Math.round(data.main.temp),
          apparentTempC: Math.round(data.main.feels_like),
          humidityPercent: data.main.humidity,
          windSpeedKmh: Math.round(data.wind.speed * 3.6),
          precipitationMm: data.rain?.["1h"] || 0,
          conditionText: desc.charAt(0).toUpperCase() + desc.slice(1),
          weatherCode: cond === "Rain" ? 61 : cond === "Thunderstorm" ? 95 : cond === "Clouds" ? 2 : 0,
          isDay: true,
          observedAt: new Date().toISOString(),
          provider: "OPENWEATHER",
        }
      }
    } catch (owErr) {
      console.warn("[WeatherService] OpenWeather query failed, trying Open-Meteo:", owErr)
    }
  }

  // Strategy 2: Open-Meteo High-Resolution Model
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(4)}&longitude=${lng.toFixed(
      4
    )}&current=temperature_2m,relative_humidity_2m,apparent_temperature,precipitation,weather_code,wind_speed_10m,is_day&timezone=Asia%2FKolkata`

    const res = await fetch(url, { next: { revalidate: 900 } }) // Cache 15 mins
    if (!res.ok) throw new Error(`Weather API returned ${res.status}`)

    const data = await res.json()
    const current = data.current
    const interpretation = interpretWeatherCode(current.weather_code)

    return {
      stationCode,
      stationName,
      temperatureC: Math.round(current.temperature_2m),
      apparentTempC: Math.round(current.apparent_temperature),
      humidityPercent: current.relative_humidity_2m,
      windSpeedKmh: Math.round(current.wind_speed_10m),
      precipitationMm: current.precipitation,
      conditionText: interpretation.text,
      weatherCode: current.weather_code,
      isDay: current.is_day === 1,
      observedAt: current.time,
      provider: "OPEN_METEO",
    }
  } catch (err) {
    console.warn(`[WeatherService] Fallback for ${stationCode}:`, err)
    return {
      stationCode,
      stationName,
      temperatureC: 28,
      apparentTempC: 29,
      humidityPercent: 55,
      windSpeedKmh: 12,
      precipitationMm: 0,
      conditionText: "Clear & Mild",
      weatherCode: 1,
      isDay: true,
      observedAt: new Date().toISOString(),
      provider: "FALLBACK",
    }
  }
}
