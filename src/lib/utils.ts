import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs))
}

/**
 * Format delay minutes into clean readable text
 */
export function formatDelay(minutes: number): {
  label: string
  color: "success" | "warning" | "destructive"
  isDelayed: boolean
} {
  if (minutes <= 0) {
    return { label: "On Time", color: "success", isDelayed: false }
  }
  if (minutes < 15) {
    return { label: `${minutes}m Late`, color: "warning", isDelayed: true }
  }
  const hours = Math.floor(minutes / 60)
  const remainingMinutes = minutes % 60
  if (hours > 0 && remainingMinutes > 0) {
    return { label: `${hours}h ${remainingMinutes}m Late`, color: "destructive", isDelayed: true }
  }
  if (hours > 0) {
    return { label: `${hours}h Late`, color: "destructive", isDelayed: true }
  }
  return { label: `${minutes}m Late`, color: "destructive", isDelayed: true }
}

/**
 * Format IST time string
 */
export function formatTimeIST(date: Date | string = new Date()): string {
  const d = typeof date === "string" ? new Date(date) : date
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  }).format(d)
}

/**
 * Calculate journey progress percentage
 */
export function calculateProgress(currentDistanceKm: number, totalDistanceKm: number): number {
  if (!totalDistanceKm || totalDistanceKm <= 0) return 0
  const pct = Math.round((currentDistanceKm / totalDistanceKm) * 100)
  return Math.min(100, Math.max(0, pct))
}
