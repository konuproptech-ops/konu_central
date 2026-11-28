import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          DEFAULT: "#0F172A",   // refined deep slate — sidebar & primary controls
          mid:     "#1E293B",   // hover slate
          soft:    "#334155",
        },
        accent: {
          DEFAULT: "#0369A1",   // calm executive cobalt
          light:   "#F0F9FF",   // subtle sky tint
        },
        surface: {
          DEFAULT: "#FFFFFF",
          subtle:  "#F8FAFC",   // calm workspace canvas
          muted:   "#F1F5F9",   // subtle fills & track backgrounds
          border:  "#E2E8F0",   // crisp 1px hairline borders
          divider: "#F1F5F9",   // light internal separators
        },
        text: {
          primary:   "#090F1C",
          secondary: "#1E293B",
          tertiary:  "#334155",
          disabled:  "#94A3B8",
        },
        rag: {
          green:     "#15803D",
          greenBg:   "#F0FDF4",
          greenBdr:  "#BBF7D0",
          amber:     "#B45309",
          amberBg:   "#FFFBEB",
          amberBdr:  "#FDE68A",
          red:       "#B91C1C",
          redBg:     "#FFF1F2",
          redBdr:    "#FECDD3",
          neutral:   "#475569",
          neutralBg: "#F8FAFC",
        },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        mono: ["var(--font-mono)", "Menlo", "monospace"],
      },
      fontSize: {
        "2xs": ["0.75rem", { lineHeight: "1.15rem" }], // 12px minimum readable metadata
      },
      spacing: {
        "18": "4.5rem",
      },
      borderRadius: {
        "sm": "0.25rem",
        DEFAULT: "0.375rem",
        "md": "0.5rem",
        "lg": "0.75rem",
        "xl": "1rem",
      },
      boxShadow: {
        "card":  "0 1px 2px 0 rgb(15 23 42 / 0.03)",
        "panel": "0 1px 3px 0 rgb(15 23 42 / 0.06), 0 1px 2px -1px rgb(15 23 42 / 0.04)",
        "float": "0 10px 25px -5px rgb(15 23 42 / 0.08), 0 4px 10px -4px rgb(15 23 42 / 0.04)",
      },
      keyframes: {
        "fade-in": { from: { opacity: "0", transform: "translateY(3px)" }, to: { opacity: "1", transform: "translateY(0)" } },
        "slide-in": { from: { opacity: "0", transform: "translateX(-6px)" }, to: { opacity: "1", transform: "translateX(0)" } },
      },
      animation: {
        "fade-in":  "fade-in 0.15s ease-out",
        "slide-in": "slide-in 0.18s ease-out",
      },
    },
  },
  plugins: [],
};
export default config;
