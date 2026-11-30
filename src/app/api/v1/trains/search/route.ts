import { NextRequest } from "next/server"
import { z } from "zod"
import { searchMockTrains } from "@/lib/mock-provider"
import { createServerSupabaseClient } from "@/lib/supabase-server"
import { RailCoreProvider } from "@/lib/railcore-provider"
import { successResponse, errorResponse, AppError } from "@/lib/errors"

const SearchQuerySchema = z.object({
  q: z.string().trim().max(50, "Search query cannot exceed 50 characters").default(""),
})

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url)
    const parsed = SearchQuerySchema.safeParse({
      q: searchParams.get("q") ?? "",
    })
    if (!parsed.success) {
      throw new AppError("INVALID_REQUEST", parsed.error.issues[0]?.message || "Invalid search query", {
        statusCode: 400,
      })
    }
    const query = parsed.data.q

    // 1. Live RailCore Provider Search (Covers ALL 10,000+ Indian Trains)
    if (query.trim()) {
      try {
        const liveResults = await RailCoreProvider.searchTrains(query)
        if (liveResults && liveResults.length > 0) {
          return successResponse(liveResults, { dataOrigin: "LIVE" })
        }
      } catch (err) {
        console.warn("[Search] RailCore query error, falling back to database:", err)
      }
    }

    // 2. Try Supabase
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const supabase = await createServerSupabaseClient()
        let sbQuery = supabase.from("trains").select("*")
        if (query.trim()) {
          sbQuery = sbQuery.or(
            `train_name.ilike.%${query}%,train_number.ilike.%${query}%,origin_name.ilike.%${query}%,destination_name.ilike.%${query}%`
          )
        }
        const { data, error } = await sbQuery.limit(10)
        if (!error && data && data.length > 0) {
          const mapped = data.map((item) => ({
            trainNumber: item.train_number,
            trainName: item.train_name,
            originCode: item.origin_code,
            originName: item.origin_name,
            destinationCode: item.destination_code,
            destinationName: item.destination_name,
            totalDistanceKm: item.total_distance_km,
            durationHours: item.duration_hours,
            status: "ON_TIME" as const,
            delayMinutes: 0,
          }))
          return successResponse(mapped, { dataOrigin: "LIVE" })
        }
      } catch (err) {
        console.warn("[Search] Supabase lookup skipped:", err)
      }
    }

    // 3. Fallback to Mock data
    const mockResults = searchMockTrains(query)
    return successResponse(mockResults, { dataOrigin: "MOCK" })
  } catch (err) {
    return errorResponse(err)
  }
}
