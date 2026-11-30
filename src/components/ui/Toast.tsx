"use client"

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react"
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react"

export type ToastVariant = "default" | "success" | "destructive" | "error" | "info"

export interface ToastOptions {
  title: string
  description?: string
  variant?: ToastVariant
}

interface ToastItem {
  id: string
  title: string
  description?: string
  variant: "default" | "success" | "destructive"
}

interface ToastContextType {
  toast: (options: ToastOptions) => void
  showToast: (messageOrTitle: string, type?: "success" | "error" | "info" | "default", description?: string) => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const toast = useCallback((options: ToastOptions) => {
    const id = Math.random().toString(36).substring(2, 9)
    const normalizedVariant: "default" | "success" | "destructive" =
      options.variant === "destructive" || options.variant === "error"
        ? "destructive"
        : options.variant === "success"
        ? "success"
        : "default"

    const newToast: ToastItem = {
      id,
      title: options.title,
      description: options.description,
      variant: normalizedVariant,
    }

    setToasts((prev) => [...prev, newToast])

    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id))
    }, 4000)
  }, [])

  const showToast = useCallback(
    (messageOrTitle: string, type: "success" | "error" | "info" | "default" = "default", description?: string) => {
      toast({
        title: messageOrTitle,
        description,
        variant: type === "error" ? "destructive" : type === "success" ? "success" : "default",
      })
    },
    [toast]
  )

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id))
  }

  return (
    <ToastContext.Provider value={{ toast, showToast }}>
      {children}
      {/* Toast viewport */}
      <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start justify-between gap-3 p-4 rounded-2xl shadow-xl border backdrop-blur-md transition-all animate-in fade-in slide-in-from-bottom-2 ${
              t.variant === "destructive"
                ? "bg-red-900/90 text-white border-red-700"
                : t.variant === "success"
                ? "bg-[#004449] text-white border-[#d7ffc2]/30"
                : "bg-[#fffef0] text-[#004449] border-[#004449]/20"
            }`}
          >
            <div className="flex items-start gap-2.5">
              {t.variant === "destructive" ? (
                <AlertCircle className="w-5 h-5 text-red-300 mt-0.5 shrink-0" />
              ) : t.variant === "success" ? (
                <CheckCircle2 className="w-5 h-5 text-[#0bff80] mt-0.5 shrink-0" />
              ) : (
                <Info className="w-5 h-5 text-[#483cff] mt-0.5 shrink-0" />
              )}
              <div>
                <h5 className="font-bold text-sm leading-tight">{t.title}</h5>
                {t.description && (
                  <p className="text-xs opacity-90 mt-0.5 leading-normal">{t.description}</p>
                )}
              </div>
            </div>
            <button
              onClick={() => removeToast(t.id)}
              className="p-1 rounded-full hover:bg-black/10 transition-colors"
            >
              <X className="w-4 h-4 opacity-70" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider")
  }
  return context
}
