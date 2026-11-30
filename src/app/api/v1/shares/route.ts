import { NextRequest } from "next/server"
import { z } from "zod"
import { generateShareToken, hashShareToken } from "@/lib/share-tokens"
import { RedisCache } from "@/lib/redis-cache"
import { createServerSupabaseClient } from "@/lib/supabase-server"
import { successResponse, errorResponse, AppError } from "@/lib/errors"

const CreateShareSchema = z.object({
  trainNumber: z
    .string()
    .trim()
    .min(1, "Train number is required")
    .max(20, "Train number is too long")
    .regex(/^[A-Za-z0-9-]+$/, "Invalid train number format"),
  expiresInHours: z.union([z.literal(24), z.literal(72), z.literal(168)]).default(24),
})

export interface ShareRecord {
  tokenHash: string
  trainNumber: string
  expiresAt: string
  revokedAt: string | null
  createdAt: string
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null)
    const parsed = CreateShareSchema.safeParse(body)
    if (!parsed.success) {
      throw new AppError("INVALID_REQUEST", parsed.error.issues[0]?.message || "Invalid share request", {
        statusCode: 400,
      })
    }

    const { trainNumber, expiresInHours } = parsed.data
    const rawToken = generateShareToken()
    const tokenHash = hashShareToken(rawToken)
    const now = new Date()
    const expiresAt = new Date(now.getTime() + expiresInHours * 3600 * 1000).toISOString()

    const record: ShareRecord = {
      tokenHash,
      trainNumber,
      expiresAt,
      revokedAt: null,
      createdAt: now.toISOString(),
    }

    // Store in Upstash Redis with TTL
    await RedisCache.set(`rg_share:${tokenHash}`, record, expiresInHours * 3600)

    // Best-effort persist in Supabase share_links if table exists
    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const supabase = await createServerSupabaseClient()
        const {
          data: { user },
        } = await supabase.auth.getUser()

        await supabase.from("share_links").insert({
          token_hash: tokenHash,
          train_number: trainNumber,
          user_id: user?.id ?? null,
          expires_at: expiresAt,
        })
      } catch {
        // Table may not exist yet; Redis remains authoritative
      }
    }

    const origin = request.nextUrl.origin
    return successResponse({
      token: rawToken,
      shareUrl: `${origin}/share/${rawToken}`,
      trainNumber,
      expiresAt,
    })
  } catch (err) {
    return errorResponse(err)
  }
}
