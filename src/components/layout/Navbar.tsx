"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { Train, Navigation, BarChart3, Compass, Sparkles, Heart, LogOut, LogIn, Zap } from "lucide-react"
import { useAuth } from "@/contexts/AuthContext"
import { useFavourites } from "@/hooks/useFavourites"
import { FavouritesDrawer } from "@/components/train/FavouritesDrawer"

export function Navbar() {
  const pathname = usePathname()
  const { user, openAuthModal, signOut } = useAuth()
  const { favourites } = useFavourites()
  const [isFavOpen, setIsFavOpen] = useState(false)
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false)

  // Extract active train from pathname if available (e.g. /track/17210)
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

  const navLinks = [
    { href: "/track", label: "Search & Track", icon: Train },
    { href: `/track/${activeTrain}`, label: "Live Map", icon: Navigation },
    { href: `/track/${activeTrain}/analytics`, label: "Analytics", icon: BarChart3 },
    { href: `/track/${activeTrain}/companion`, label: "Companion", icon: Compass },
  ]

  return (
    <>
      <header className="sticky top-0 z-50 bg-[#004449] text-[#fffef0] shadow-md border-b border-[#002629]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Brand */}
          <Link href="/track" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#483cff] to-[#2e22d4] ring-1 ring-white/20 flex items-center justify-center text-[#d7ffc2] shadow-md group-hover:scale-105 transition-transform">
              <Zap className="w-5 h-5 fill-[#d7ffc2] text-[#d7ffc2]" />
            </div>
            <div className="flex flex-col">
              <div className="flex items-center gap-2">
                <span className="font-black text-xl tracking-tight text-[#fffef0] leading-none">
                  Flash
                </span>
                <span className="text-[10px] font-extrabold tracking-widest uppercase px-2 py-0.5 rounded-full bg-[#d7ffc2] text-[#004449] shadow-xs">
                  Live
                </span>
              </div>
              <span className="text-[10px] font-medium tracking-wide text-[#fffef0]/65 mt-0.5 hidden sm:inline">
                Real-Time Rail Intelligence
              </span>
            </div>
          </Link>

          {/* Desktop Nav */}
          <nav className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => {
              const Icon = link.icon
              const isActive = pathname === link.href
              return (
                <Link
                  key={link.label}
                  href={link.href}
                  prefetch={true}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-semibold tracking-wide transition-all active:scale-95 ${
                    isActive
                      ? "bg-[#fffef0] text-[#004449] shadow-sm"
                      : "text-[#fffef0]/80 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {link.label}
                </Link>
              )
            })}
          </nav>

          {/* Action Buttons */}
          <div className="flex items-center gap-2.5">
            {/* Favourites Button */}
            <button
              onClick={() => setIsFavOpen(true)}
              className="relative p-2 rounded-full bg-white/10 hover:bg-white/20 text-[#fffef0] transition-colors"
              title="Saved Favourites"
            >
              <Heart className="w-4 h-4" />
              {favourites.length > 0 && (
                <span suppressHydrationWarning className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-[#0bff80] text-[#004449] text-[10px] font-extrabold flex items-center justify-center">
                  {favourites.length}
                </span>
              )}
            </button>

            {/* Auth Button / Profile Menu */}
            {user ? (
              <div className="relative">
                <button
                  onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-white/15 hover:bg-white/25 text-xs font-medium text-[#fffef0] transition-colors"
                >
                  <div className="w-5 h-5 rounded-full bg-[#d7ffc2] text-[#004449] flex items-center justify-center text-[10px] font-bold">
                    {user.email?.charAt(0).toUpperCase()}
                  </div>
                  <span className="max-w-[100px] truncate hidden sm:inline">
                    {user.email?.split("@")[0]}
                  </span>
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-48 bg-white rounded-2xl shadow-xl border border-[#004449]/15 p-2 z-50 text-[#004449] animate-in fade-in slide-in-from-top-1">
                    <div className="px-3 py-2 border-b border-gray-100 mb-1">
                      <p className="text-[11px] text-gray-500 font-medium">Signed in as</p>
                      <p className="text-xs font-bold truncate">{user.email}</p>
                    </div>
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false)
                        setIsFavOpen(true)
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl hover:bg-gray-100 transition-colors"
                    >
                      <Heart className="w-3.5 h-3.5 text-rose-500" />
                      <span>My Favourites</span>
                    </button>
                    <button
                      onClick={() => {
                        setIsUserMenuOpen(false)
                        signOut()
                      }}
                      className="w-full flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-xl text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                onClick={openAuthModal}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-xs font-bold text-[#fffef0] transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign In</span>
              </button>
            )}

            {/* Quick Track Highlight */}
            <Link
              href={`/track/${activeTrain}`}
              className="hidden lg:flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#483cff] hover:bg-[#3d32e6] text-[#fffef0] text-xs font-bold shadow-sm transition-all hover:scale-[1.02]"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Track #{activeTrain}</span>
            </Link>
          </div>
        </div>
      </header>

      {/* Slide-over Favourites Drawer */}
      <FavouritesDrawer isOpen={isFavOpen} onClose={() => setIsFavOpen(false)} />
    </>
  )
}
