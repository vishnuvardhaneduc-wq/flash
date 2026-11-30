import type { Metadata } from "next"
import "./globals.css"
import { QueryProvider } from "@/providers/QueryProvider"
import { AuthProvider } from "@/contexts/AuthContext"
import { FavouritesProvider } from "@/contexts/FavouritesContext"
import { AuthModal } from "@/components/auth/AuthModal"
import { Navbar } from "@/components/layout/Navbar"
import { MobileNav } from "@/components/layout/MobileNav"
import { NavigationProgress } from "@/components/layout/NavigationProgress"
import { ToastProvider } from "@/components/ui/Toast"

export const metadata: Metadata = {
  title: "Flash — Real-Time Railway Tracking & Journey Intelligence",
  description:
    "Track live trains across India with real-time delays, interactive route map, weather companion and station telemetry.",
  icons: {
    icon: "/favicon.ico",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#fffef0] text-[#004449] flex flex-col font-sans pb-16 md:pb-0 overflow-x-hidden">
        <QueryProvider>
          <AuthProvider>
            <ToastProvider>
              <FavouritesProvider>
                <NavigationProgress />
                <Navbar />
                <main className="flex-1 flex flex-col">{children}</main>
                <MobileNav />
                <AuthModal />
              </FavouritesProvider>
            </ToastProvider>
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  )
}
