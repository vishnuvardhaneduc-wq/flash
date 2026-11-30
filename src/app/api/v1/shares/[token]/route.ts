import { NextRequest, NextResponse } from "next/server"
import { hashShareToken } from "@/lib/share-tokens"
import { RedisCache } from "@/lib/redis-cache"
import { createServerSupabaseClient } from "@/lib/supabase-server"
import { RailCoreProvider } from "@/lib/railcore-provider"
import { getMockTrainByNumber, TrainDetail } from "@/lib/mock-provider"
import { errorResponse, AppError } from "@/lib/errors"
import type { ShareRecord } from "../route"

async function resolveShareRecord(tokenHash: string): Promise<ShareRecord | null> {
  // 1. Check Redis first
  const cached = await RedisCache.get<ShareRecord>(`rg_share:${tokenHash}`)
  if (cached) {
    return cached
  }

  // 2. Fallback to Supabase share_links
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const supabase = await createServerSupabaseClient()
      const { data } = await supabase
        .from("share_links")
        .select("token_hash, train_number, expires_at, revoked_at, created_at")
        .eq("token_hash", tokenHash)
        .single()

      if (data) {
        return {
          tokenHash: data.token_hash,
          trainNumber: data.train_number,
          expiresAt: data.expires_at,
          revokedAt: data.revoked_at,
          createdAt: data.created_at,
        }
      }
    } catch {
      // Ignore if table not present
    }
  }

  return null
}

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    if (!token || token.length < 16 || token.length > 128) {
      throw new AppError("NOT_FOUND", "This shared journey is no longer available.", { statusCode: 404 })
    }

    const tokenHash = hashShareToken(token)
    const record = await resolveShareRecord(tokenHash)

    if (!record || record.revokedAt || new Date(record.expiresAt).getTime() <= Date.now()) {
      throw new AppError("NOT_FOUND", "This shared journey is no longer available.", { statusCode: 404 })
    }

    // Fetch live train status (no user PII included)
    let train: TrainDetail | null = null
    try {
      train = await RailCoreProvider.getLiveStatus(record.trainNumber)
    } catch {
      // Fall back below
    }

    if (!train) {
      train = getMockTrainByNumber(record.trainNumber) ?? null
    }

    if (!train) {
      throw new AppError("NOT_FOUND", "Train data is currently unavailable.", { statusCode: 404 })
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          train,
          expiresAt: record.expiresAt,
        },
        meta: {
          dataOrigin: train.dataOrigin,
          dataUpdatedAt: train.observedAt || new Date().toISOString(),
        },
      },
      {
        headers: {
          "Cache-Control": "no-store",
        },
      }
    )
  } catch (err) {
    return errorResponse(err)
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    if (!token) {
      throw new AppError("INVALID_REQUEST", "Share token is required", { statusCode: 400 })
    }

    const tokenHash = hashShareToken(token)
    const revokedAt = new Date().toISOString()

    const existing = await RedisCache.get<ShareRecord>(`rg_share:${tokenHash}`)
    if (existing) {
      await RedisCache.set(`rg_share:${tokenHash}`, { ...existing, revokedAt }, 60)
    }

    if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
      try {
        const supabase = await createServerSupabaseClient()
        await supabase
          .from("share_links")
          .update({ revoked_at: revokedAt })
          .eq("token_hash", tokenHash)
      } catch {
        // Ignore if table not present
      }
    }

    return NextResponse.json(
      { success: true, data: { revoked: true } },
      { headers: { "Cache-Control": "no-store" } }
    )
  } catch (err) {
    return errorResponse(err)
  }
}
