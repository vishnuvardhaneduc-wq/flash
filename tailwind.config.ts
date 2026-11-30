import type { Config } from "tailwindcss"

const config: Config = {
  darkMode: ["class"],
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        // Going™ Design System Tokens
        "deep-lagoon": "#004449",
        "electric-iris": "#483cff",
        parchment: "#fffef0",
        "ink-black": "#000000",
        "mint-wash": "#d7ffc2",
        "lime-pulse": "#0bff80",
        "delay-amber": "#f59e0b",
        "delay-surface": "#fef3c7",
        "mint-surface": "#e8f8ee",
        "border-subtle": "#e5e7eb",
        "border-hairline": "#d9dfde",
        primary: {
          DEFAULT: "#004449",
          foreground: "#ffffff",
          dark: "#002629",
        },
        secondary: {
          DEFAULT: "#483cff",
          foreground: "#ffffff",
        },
        accent: {
          DEFAULT: "#10b981",
          foreground: "#ffffff",
        },
        muted: {
          DEFAULT: "#f4f4f1",
          foreground: "#556061",
        },
        surface: {
          DEFAULT: "#f9f9f6",
          card: "#ffffff",
          parchment: "#fffef0",
          mint: "#d7ffc2",
          dark: "#004449",
        },
      },
      borderRadius: {
        card: "24px",
        pill: "900px",
        input: "16px",
      },
      fontFamily: {
        sans: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "sans-serif"],
      },
      boxShadow: {
        subtle: "rgba(0, 0, 0, 0.04) 0px 2px 8px 0px",
        card: "0 10px 30px -10px rgba(0, 68, 73, 0.08)",
      },
    },
  },
  plugins: [],
}
export default config
