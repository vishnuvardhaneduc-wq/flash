export class AppError extends Error {
  public readonly code: string
  public readonly statusCode: number
  public readonly retryable: boolean

  constructor(
    code: string,
    message: string,
    options?: { statusCode?: number; retryable?: boolean; cause?: unknown }
  ) {
    super(message, { cause: options?.cause })
    this.name = "AppError"
    this.code = code
    this.statusCode = options?.statusCode ?? 500
    this.retryable = options?.retryable ?? false
  }
}

export type ApiResponse<T> =
  | {
      success: true
      data: T
      meta?: {
        cached?: boolean
        dataOrigin?: "LIVE" | "MOCK"
        dataUpdatedAt?: string
        freshness?: "FRESH" | "STALE" | "APPROXIMATE"
      }
    }
  | {
      success: false
      error: {
        code: string
        message: string
        retryable: boolean
      }
    }

export function successResponse<T>(
  data: T,
  meta?: {
    cached?: boolean
    dataOrigin?: "LIVE" | "MOCK"
    dataUpdatedAt?: string
    freshness?: "FRESH" | "STALE" | "APPROXIMATE"
  }
): Response {
  return Response.json({
    success: true,
    data,
    meta: {
      dataOrigin: "MOCK",
      freshness: "FRESH",
      dataUpdatedAt: new Date().toISOString(),
      ...meta,
    },
  })
}

export function errorResponse(error: unknown): Response {
  if (error instanceof AppError) {
    return Response.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          retryable: error.retryable,
        },
      },
      { status: error.statusCode }
    )
  }

  console.error("[Flash Unhandled Error]:", error)
  return Response.json(
    {
      success: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected error occurred. Please try again.",
        retryable: true,
      },
    },
    { status: 500 }
  )
}
