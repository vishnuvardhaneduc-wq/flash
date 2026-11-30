import React from "react"
import { SearchX, ArrowRight } from "lucide-react"

interface EmptyStateProps {
  title?: string
  description?: string
  actionLabel?: string
  onAction?: () => void
}

export function EmptyState({
  title = "No trains found",
  description = "We couldn't find any railway service matching your query. Try searching by number like 12951 or 12002.",
  actionLabel,
  onAction,
}: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center p-8 text-center bg-white rounded-2xl border border-[#004449]/10 shadow-sm space-y-3">
      <div className="w-12 h-12 rounded-full bg-[#FAF8E8] text-[#004449]/70 flex items-center justify-center">
        <SearchX className="w-6 h-6" />
      </div>
      <h3 className="text-lg font-bold text-[#004449]">{title}</h3>
      <p className="text-sm text-[#004449]/70 max-w-sm">{description}</p>
      {actionLabel && onAction && (
        <button
          onClick={onAction}
          className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#483cff] hover:bg-[#392de0] text-white text-xs font-bold transition-all shadow-sm"
        >
          <span>{actionLabel}</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  )
}
