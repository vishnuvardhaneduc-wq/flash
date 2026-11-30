import { describe, it, expect } from "vitest"
import { generateShareToken, hashShareToken } from "../share-tokens"
import { formatDelay, calculateProgress } from "../utils"

describe("Share Token Security (FR-008)", () => {
  it("generates unique 256-bit URL-safe tokens", () => {
    const t1 = generateShareToken()
    const t2 = generateShareToken()
    expect(t1).not.toBe(t2)
    expect(t1.length).toBeGreaterThanOrEqual(40)
    expect(t1).toMatch(/^[A-Za-z0-9_-]+$/)
  })

  it("hashes tokens deterministically with SHA-256", () => {
    const token = "sample-token-123"
    const h1 = hashShareToken(token)
    const h2 = hashShareToken(token)
    expect(h1).toBe(h2)
    expect(h1).toHaveLength(64)
    expect(h1).not.toBe(token)
  })
})

describe("Domain Utilities (FR-003, FR-005)", () => {
  it("formats delay minutes accurately across ranges", () => {
    expect(formatDelay(0)).toEqual({ label: "On Time", color: "success", isDelayed: false })
    expect(formatDelay(10)).toEqual({ label: "10m Late", color: "warning", isDelayed: true })
    expect(formatDelay(45)).toEqual({ label: "45m Late", color: "destructive", isDelayed: true })
    expect(formatDelay(75)).toEqual({ label: "1h 15m Late", color: "destructive", isDelayed: true })
    expect(formatDelay(120)).toEqual({ label: "2h Late", color: "destructive", isDelayed: true })
  })

  it("clamps journey progress between 0 and 100", () => {
    expect(calculateProgress(0, 1000)).toBe(0)
    expect(calculateProgress(500, 1000)).toBe(50)
    expect(calculateProgress(1200, 1000)).toBe(100)
    expect(calculateProgress(-50, 1000)).toBe(0)
    expect(calculateProgress(100, 0)).toBe(0)
  })
})
