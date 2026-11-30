"use client"

import { useFavouritesContext, type FavouriteTrain } from "@/contexts/FavouritesContext"

export type { FavouriteTrain }

export function useFavourites() {
  return useFavouritesContext()
}
