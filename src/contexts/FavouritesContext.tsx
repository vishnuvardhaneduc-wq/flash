"use client"

import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { useToast } from "@/components/ui/Toast"
import { createClient } from "@/lib/supabase-client"

export interface FavouriteTrain {
  id?: string
  trainNumber: string
  trainName: string
  originCode: string
  destinationCode: string
  created_at?: string
}

interface FavouritesContextType {
  favourites: FavouriteTrain[]
  isLoading: boolean
  isFavourite: (trainNumber: string) => boolean
  toggleFavourite: (train: {
    trainNumber: string
    trainName: string
    originCode?: string
    destinationCode?: string
  }) => Promise<void>
  refetch: () => Promise<void>
}

const LOCAL_STORAGE_KEY = "rg_favourites"

const FavouritesContext = createContext<FavouritesContextType | undefined>(undefined)

export function FavouritesProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth()
  const { showToast } = useToast()
  const supabase = useMemo(() => createClient(), [])

  const [favourites, setFavourites] = useState<FavouriteTrain[]>([])
  const [isLoading, setIsLoading] = useState(true)

  // Load favourites from Supabase if logged in, otherwise localStorage
  const loadFavourites = useCallback(async () => {
    setIsLoading(true)

    // First try localStorage for instant availability
    try {
      const stored = localStorage.getItem(LOCAL_STORAGE_KEY)
      if (stored) {
        setFavourites(JSON.parse(stored))
      }
    } catch {}

    // If logged in, fetch from Supabase
    if (user && !user.id.startsWith("demo-")) {
      try {
        const { data, error } = await supabase
          .from("favourites")
          .select("*")
          .eq("user_id", user.id)
          .order("created_at", { ascending: false })

        if (!error && data) {
          const mapped: FavouriteTrain[] = data.map((d) => ({
            id: d.id,
            trainNumber: d.train_number,
            trainName: d.train_name,
            originCode: d.origin_code,
            destinationCode: d.destination_code,
            created_at: d.created_at,
          }))
          setFavourites(mapped)
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(mapped))
        }
      } catch (err) {
        console.warn("[Favourites] Supabase fetch error:", err)
      }
    }

    setIsLoading(false)
  }, [user, supabase])

  useEffect(() => {
    loadFavourites()
  }, [loadFavourites])

  const isFavourite = useCallback(
    (trainNumber: string) => {
      return favourites.some((f) => f.trainNumber === trainNumber)
    },
    [favourites]
  )

  const toggleFavourite = useCallback(
    async (train: {
      trainNumber: string
      trainName: string
      originCode?: string
      destinationCode?: string
    }) => {
      const exists = favourites.some((f) => f.trainNumber === train.trainNumber)

      if (exists) {
        // Remove
        const updated = favourites.filter((f) => f.trainNumber !== train.trainNumber)
        setFavourites(updated)
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated))
        } catch {}

        if (user && !user.id.startsWith("demo-")) {
          await supabase
            .from("favourites")
            .delete()
            .eq("user_id", user.id)
            .eq("train_number", train.trainNumber)
        }
        showToast(`Removed #${train.trainNumber} from Favourites`, "info")
      } else {
        // Add
        const newFav: FavouriteTrain = {
          trainNumber: train.trainNumber,
          trainName: train.trainName,
          originCode: train.originCode || "SRC",
          destinationCode: train.destinationCode || "DEST",
          created_at: new Date().toISOString(),
        }
        const updated = [newFav, ...favourites]
        setFavourites(updated)
        try {
          localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(updated))
        } catch {}

        if (user && !user.id.startsWith("demo-")) {
          await supabase.from("favourites").insert({
            user_id: user.id,
            train_number: newFav.trainNumber,
            train_name: newFav.trainName,
            origin_code: newFav.originCode,
            destination_code: newFav.destinationCode,
          })
        }
        showToast(`Added #${train.trainNumber} to Favourites!`, "success")
      }
    },
    [favourites, user, supabase, showToast]
  )

  return (
    <FavouritesContext.Provider
      value={{
        favourites,
        isLoading,
        isFavourite,
        toggleFavourite,
        refetch: loadFavourites,
      }}
    >
      {children}
    </FavouritesContext.Provider>
  )
}

export function useFavouritesContext() {
  const context = useContext(FavouritesContext)
  if (!context) {
    throw new Error("useFavouritesContext must be used within a FavouritesProvider")
  }
  return context
}
