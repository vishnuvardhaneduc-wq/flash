"use client"

import React, { useState } from "react"
import Link from "next/link"
import { useFavourites } from "@/hooks/useFavourites"
import { useAuth } from "@/contexts/AuthContext"
import { X, Heart, Train, ArrowRight, Trash2, Sparkles, UserCheck } from "lucide-react"

interface FavouritesDrawerProps {
  isOpen: boolean
  onClose: () => void
}

export function FavouritesDrawer({ isOpen, onClose }: FavouritesDrawerProps) {
  const { favourites, toggleFavourite } = useFavourites()
  const { user, openAuthModal } = useAuth()
  const [confirmRemoveTrain, setConfirmRemoveTrain] = useState<string | null>(null)

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#fffef0] h-full shadow-2xl border-l border-[#004449]/15 flex flex-col animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="p-6 border-b border-[#004449]/10 flex items-center justify-between bg-white">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-full bg-rose-50 flex items-center justify-center text-rose-500">
              <Heart className="w-5 h-5 fill-rose-500" />
            </div>
            <div>
              <h3 className="font-bold text-lg text-[#004449]">Favourite Trains</h3>
              <span className="text-xs text-[#004449]/60 font-medium">
                {favourites.length} saved route{favourites.length === 1 ? "" : "s"}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-full hover:bg-gray-100 text-[#004449]/60 hover:text-[#004449] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Sync Status Banner */}
        <div className="px-6 py-2.5 bg-[#d7ffc2]/50 border-b border-[#004449]/10 flex items-center justify-between text-xs text-[#004449]">
          <div className="flex items-center gap-1.5 font-medium">
            <UserCheck className="w-3.5 h-3.5 text-[#004449]" />
            <span>
              {user ? (
                <>Synced with <strong className="font-semibold">{user.email}</strong></>
              ) : (
                "Saved locally on this device"
              )}
            </span>
          </div>
          {!user && (
            <button
              onClick={() => {
                onClose()
                openAuthModal()
              }}
              className="text-[#483cff] font-bold hover:underline"
            >
              Sign in to sync
            </button>
          )}
        </div>

        {/* Favourites List */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          {favourites.length === 0 ? (
            <div className="text-center py-16 space-y-3 text-[#004449]/60">
              <div className="w-12 h-12 mx-auto rounded-full bg-[#004449]/5 flex items-center justify-center text-[#004449]/40">
                <Heart className="w-6 h-6" />
              </div>
              <p className="font-bold text-sm text-[#004449]">No favourites saved yet</p>
              <p className="text-xs text-[#004449]/60 max-w-xs mx-auto">
                Click the heart icon on any train card or tracking page to pin it here for instant one-tap tracking.
              </p>
            </div>
          ) : (
            favourites.map((fav) => (
              <div
                key={fav.trainNumber}
                className="bg-white rounded-2xl p-4 border border-[#004449]/10 shadow-sm flex items-center justify-between hover:border-[#483cff]/30 transition-all group"
              >
                <Link
                  href={`/track/${fav.trainNumber}`}
                  onClick={onClose}
                  className="flex items-center gap-3 min-w-0 flex-1 mr-2"
                >
                  <div className="w-9 h-9 rounded-xl bg-[#004449]/5 group-hover:bg-[#483cff]/10 flex items-center justify-center text-[#483cff] shrink-0 transition-colors">
                    <Train className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-[#483cff]">
                        #{fav.trainNumber}
                      </span>
                      <span className="font-bold text-sm text-[#004449] truncate">
                        {fav.trainName}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#004449]/60 truncate mt-0.5">
                      {fav.originCode} ➔ {fav.destinationCode}
                    </div>
                  </div>
                </Link>

                <div className="flex items-center gap-1.5 shrink-0">
                  {confirmRemoveTrain === fav.trainNumber ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          toggleFavourite(fav)
                          setConfirmRemoveTrain(null)
                        }}
                        className="px-2.5 py-1.5 rounded-full bg-rose-600 text-white text-[11px] font-bold hover:bg-rose-700 transition-colors min-h-[36px]"
                      >
                        Remove
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveTrain(null)}
                        className="px-2 py-1.5 rounded-full bg-gray-100 text-[#004449] text-[11px] font-bold hover:bg-gray-200 transition-colors min-h-[36px]"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <>
                      <Link
                        href={`/track/${fav.trainNumber}`}
                        onClick={onClose}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full bg-[#d7ffc2] text-[#004449] hover:bg-[#c2f5a6] transition-colors"
                        title="Track Now"
                      >
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveTrain(fav.trainNumber)}
                        className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full hover:bg-rose-50 text-gray-400 hover:text-rose-500 transition-colors"
                        title="Remove from favourites"
                        aria-label={`Remove #${fav.trainNumber} from favourites`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-[#004449]/10 bg-white text-center">
          <Link
            href="/track"
            onClick={onClose}
            className="w-full py-2.5 rounded-full bg-[#004449]/5 hover:bg-[#004449]/10 text-[#004449] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#483cff]" />
            <span>Search more trains to add</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
