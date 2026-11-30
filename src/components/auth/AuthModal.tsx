"use client"

import React, { useState } from "react"
import { useAuth } from "@/contexts/AuthContext"
import { useToast } from "@/components/ui/Toast"
import { X, Mail, Lock, Sparkles, Loader2, ShieldCheck, CheckCircle2 } from "lucide-react"

export function AuthModal() {
  const { isAuthModalOpen, closeAuthModal, signInWithOtp, signInWithPassword, signUpWithPassword, signInWithDemoAccount } = useAuth()
  const { showToast } = useToast()

  const [mode, setMode] = useState<"otp" | "password" | "signup">("otp")
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [isLoading, setIsLoading] = useState(false)
  const [otpSent, setOtpSent] = useState(false)

  if (!isAuthModalOpen) return null

  const handleDemoLogin = async () => {
    setIsLoading(true)
    await signInWithDemoAccount()
    setIsLoading(false)
    showToast("Signed in as Vishnu Paramata (Instant Demo)!", "success")
    closeAuthModal()
  }

  const handleOtpSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) {
      showToast("Please enter a valid email", "error")
      return
    }

    setIsLoading(true)
    const { error } = await signInWithOtp(email.trim())
    setIsLoading(false)

    if (error) {
      showToast(error.message || "Failed to send login link", "error")
    } else {
      setOtpSent(true)
      showToast("Check your email for your secure login link!", "success")
    }
  }

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) {
      showToast("Email and password are required", "error")
      return
    }

    setIsLoading(true)
    if (mode === "signup") {
      const { error } = await signUpWithPassword(email.trim(), password)
      setIsLoading(false)
      if (error) {
        showToast(error.message || "Sign up failed", "error")
      } else {
        showToast("Account created successfully! You are now signed in.", "success")
        closeAuthModal()
      }
    } else {
      const { error } = await signInWithPassword(email.trim(), password)
      setIsLoading(false)
      if (error) {
        showToast(error.message || "Sign in failed", "error")
      } else {
        showToast("Welcome back to Flash!", "success")
        closeAuthModal()
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-md bg-[#fffef0] rounded-3xl p-6 sm:p-8 shadow-2xl border border-[#004449]/15">
        {/* Close Button */}
        <button
          onClick={closeAuthModal}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-[#004449]/5 text-[#004449]/60 hover:text-[#004449] transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="space-y-2 mb-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#d7ffc2] text-[#004449] text-xs font-bold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#004449]" />
            <span>Supabase Secure Auth</span>
          </div>
          <h2 className="text-2xl font-black text-[#004449] tracking-tight">
            {otpSent
              ? "Check your inbox"
              : mode === "signup"
              ? "Create your Flash account"
              : "Sign in to Flash"}
          </h2>
          <p className="text-xs text-[#004449]/70">
            {otpSent
              ? `We sent a magic sign-in link to ${email}`
              : "Sync your favourite trains, live alerts, and custom travel companion history across devices."}
          </p>
        </div>

        {otpSent ? (
          <div className="space-y-6 text-center py-4">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#d7ffc2] flex items-center justify-center text-[#004449]">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <p className="text-sm text-[#004449]/80 font-medium">
              Click the link in the email to instantly sign in without needing a password.
            </p>
            <button
              onClick={() => {
                setOtpSent(false)
                setEmail("")
              }}
              className="text-xs font-bold text-[#483cff] hover:underline"
            >
              Use a different email or sign in with password
            </button>
          </div>
        ) : (
          <>
            {/* 1-Click Instant Demo Login */}
            <button
              type="button"
              onClick={handleDemoLogin}
              disabled={isLoading}
              className="w-full py-2.5 px-4 mb-4 rounded-2xl bg-[#d7ffc2] hover:bg-[#c3f7ab] text-[#004449] font-bold text-xs flex items-center justify-between transition-all border border-[#004449]/15 shadow-sm"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#483cff]" />
                <span>1-Click Instant Demo Login</span>
              </div>
              <span className="text-[10px] font-extrabold uppercase bg-white px-2.5 py-0.5 rounded-full text-[#483cff] shadow-xs">
                Quick Test
              </span>
            </button>

            {/* Mode Tabs */}
            <div className="flex rounded-full bg-[#004449]/5 p-1 mb-5">
              <button
                type="button"
                onClick={() => setMode("otp")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-full transition-all ${
                  mode === "otp" ? "bg-white text-[#004449] shadow-sm" : "text-[#004449]/60 hover:text-[#004449]"
                }`}
              >
                Magic Link
              </button>
              <button
                type="button"
                onClick={() => setMode("password")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-full transition-all ${
                  mode === "password" ? "bg-white text-[#004449] shadow-sm" : "text-[#004449]/60 hover:text-[#004449]"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`flex-1 py-1.5 text-xs font-bold rounded-full transition-all ${
                  mode === "signup" ? "bg-white text-[#004449] shadow-sm" : "text-[#004449]/60 hover:text-[#004449]"
                }`}
              >
                Register
              </button>
            </div>

            {/* Form */}
            {mode === "otp" ? (
              <form onSubmit={handleOtpSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#004449] block">Email address</label>
                  <div className="relative flex items-center">
                    <Mail className="absolute left-3.5 w-4 h-4 text-[#004449]/40" />
                    <input
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#004449]/15 text-[#004449] text-base sm:text-sm focus:border-[#483cff] focus:ring-2 focus:ring-[#483cff]/20 outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-full bg-[#483cff] hover:bg-[#392de0] disabled:opacity-50 text-white font-bold text-sm tracking-wide shadow-sm flex items-center justify-center gap-2 transition-all mt-4"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <Sparkles className="w-4 h-4" />
                      <span>Send Magic Link</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#004449] block">Email address</label>
                  <div className="relative flex items-center">
                    <Mail className="absolute left-3.5 w-4 h-4 text-[#004449]/40" />
                    <input
                      type="email"
                      required
                      placeholder="you@domain.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#004449]/15 text-[#004449] text-base sm:text-sm focus:border-[#483cff] focus:ring-2 focus:ring-[#483cff]/20 outline-none"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-[#004449] block">Password</label>
                  <div className="relative flex items-center">
                    <Lock className="absolute left-3.5 w-4 h-4 text-[#004449]/40" />
                    <input
                      type="password"
                      required
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#004449]/15 text-[#004449] text-base sm:text-sm focus:border-[#483cff] focus:ring-2 focus:ring-[#483cff]/20 outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 rounded-full bg-[#483cff] hover:bg-[#392de0] disabled:opacity-50 text-white font-bold text-sm tracking-wide shadow-sm flex items-center justify-center gap-2 transition-all mt-4"
                >
                  {isLoading ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <span>{mode === "signup" ? "Create Account" : "Sign In"}</span>
                  )}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </div>
  )
}
