"use client"

import React from "react"
import { AlertTriangle, RotateCcw } from "lucide-react"

interface ErrorBoundaryProps {
  children: React.ReactNode
  fallbackTitle?: string
  fallbackMessage?: string
}

interface ErrorBoundaryState {
  hasError: boolean
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false }
  }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error) {
    console.error("[ErrorBoundary]", error)
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-white rounded-3xl p-6 border border-amber-300/60 shadow-sm text-center space-y-3">
          <div className="w-10 h-10 mx-auto rounded-full bg-amber-100 text-amber-700 flex items-center justify-center">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-extrabold text-[#004449]">
            {this.props.fallbackTitle || "Widget temporarily unavailable"}
          </h3>
          <p className="text-xs text-[#004449]/70 max-w-sm mx-auto">
            {this.props.fallbackMessage || "An unexpected rendering issue occurred. You can retry without reloading the page."}
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#483cff] text-white text-xs font-bold hover:bg-[#392de0] transition-colors min-h-[44px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      )
    }

    return this.props.children
  }
}
