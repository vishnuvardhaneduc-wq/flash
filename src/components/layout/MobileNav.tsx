"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Search, Navigation, BarChart3, Compass, Heart } from "lucide-react"
import { useFavourites } from "@/hooks/useFavourites"
import { FavouritesDrawer } from "@/components/train/FavouritesDrawer"

export function MobileNav() {
  const pathname = usePathname()
  const { favourites } = useFavourites()
  const [isFavOpen, setIsFavOpen] = useState(false)

  // Extract active train number if currently on a train page
  const match = pathname.match(/\/track\/([A-Za-z0-9]+)/)
  const urlTrain = match ? match[1] : null
  const [activeTrain, setActiveTrain] = useState<string>("17210")

  useEffect(() => {
    if (urlTrain) {
      setActiveTrain(urlTrain)
      try {
        localStorage.setItem("rg_last_tracked_train", urlTrain)
      } catch {}
    } else {
      try {
        const last = localStorage.getItem("rg_last_tracked_train")
        if (last) setActiveTrain(last)
      } catch {}
    }
  }, [urlTrain])

  const tabs = [
    { href: "/track", label: "Search", icon: Search },
    { href: `/track/${activeTrain}`, label: "Live Map", icon: Navigation },
    { href: `/track/${activeTrain}/analytics`, label: "Analytics", icon: BarChart3 },
    { href: `/track/${activeTrain}/companion`, label: "Companion", icon: Compass },
  ]

  return (
    <>
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-[#004449] border-t border-white/10 px-2 py-1.5 shadow-2xl flex items-center justify-around pb-safe"
      >
        {tabs.map((tab) => {
          const Icon = tab.icon
          const isActive = pathname === tab.href
          return (
            <Link
              key={tab.label}
              href={tab.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center min-w-[54px] min-h-[48px] py-1 px-2 rounded-xl transition-all active:scale-95 ${
                isActive
                  ? "text-[#fffef0] bg-white/15 font-bold"
                  : "text-[#fffef0]/65 hover:text-white"
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? "text-[#0bff80]" : ""}`} />
              <span className="text-[10px] tracking-tight mt-1">{tab.label}</span>
            </Link>
          )
        })}

        {/* Favourites Button on Mobile */}
        <button
          type="button"
          onClick={() => setIsFavOpen(true)}
          className="relative flex flex-col items-center justify-center min-w-[54px] min-h-[48px] py-1 px-2 rounded-xl text-[#fffef0]/65 hover:text-white transition-all"
        >
          <div className="relative">
            <Heart className="w-4 h-4" />
            {favourites.length > 0 && (
              <span suppressHydrationWarning className="absolute -top-1.5 -right-2 w-3.5 h-3.5 rounded-full bg-[#0bff80] text-[#004449] text-[9px] font-black flex items-center justify-center">
                {favourites.length}
              </span>
            )}
          </div>
          <span className="text-[10px] tracking-tight mt-1">Saved</span>
        </button>
      </nav>

      {/* Favourites Drawer */}
      <FavouritesDrawer isOpen={isFavOpen} onClose={() => setIsFavOpen(false)} />
    </>
  )
}
