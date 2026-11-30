"use client"

import React, { useEffect, useState } from "react"
import { usePathname } from "next/navigation"

export function NavigationProgress() {
  const pathname = usePathname()
  const [isNavigating, setIsNavigating] = useState(false)

  // Clear progress bar as soon as route finishes changing
  useEffect(() => {
    setIsNavigating(false)
  }, [pathname])

  // Intercept internal link clicks to show instant progress feedback
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = (e.target as HTMLElement | null)?.closest("a")
      if (!target) return

      const href = target.getAttribute("href")
      if (
        !href ||
        href.startsWith("http") ||
        href.startsWith("#") ||
        target.getAttribute("target") === "_blank"
      ) {
        return
      }

      if (href !== pathname) {
        setIsNavigating(true)
      }
    }

    document.addEventListener("click", handleClick, true)
    return () => document.removeEventListener("click", handleClick, true)
  }, [pathname])

  if (!isNavigating) return null

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 z-[100] h-1 bg-[#d7ffc2]/40 overflow-hidden pointer-events-none"
    >
      <div className="h-full w-2/3 bg-[#483cff] animate-pulse rounded-r-full shadow-[0_0_10px_#483cff]" />
    </div>
  )
}
