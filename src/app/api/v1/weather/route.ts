import { NextRequest } from "next/server"
import { z } from "zod"
import { fetchStationWeather } from "@/lib/weather-service"
import { successResponse, errorResponse, AppError } from "@/lib/errors"

const WeatherQuerySchema = z.object({
  code: z.string().trim().min(1).max(16).default("STN"),
  name: z.string().trim().min(1).max(80).default("Station"),
  lat: z.coerce.number().min(-90).max(90).default(28.6143),
  lng: z.coerce.number().min(-180).max(180).default(77.2185),
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const parsed = WeatherQuerySchema.safeParse({
      code: searchParams.get("code") ?? undefined,
      name: searchParams.get("name") ?? undefined,
      lat: searchParams.get("lat") ?? undefined,
      lng: searchParams.get("lng") ?? undefined,
    })

    if (!parsed.success) {
      throw new AppError("INVALID_REQUEST", "Invalid station coordinates or parameters", {
        statusCode: 400,
      })
    }

    const { code, name, lat, lng } = parsed.data
    const weather = await fetchStationWeather(code, name, lat, lng)
    return successResponse(weather, { dataOrigin: "LIVE" })
  } catch (err) {
    return errorResponse(err)
  }
}
