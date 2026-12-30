import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        obsidian: {
          950: "#060405",
          900: "#100B0D",
          800: "#1A1215",
          700: "#281D21",
        },
        porcelain: {
          50: "#FBF8F7",
          100: "#F5EEEB",
          200: "#EAE0DC",
        },
        sunset: {
          pink: "#F43F8C",
          rose: "#FB7185",
          deepPink: "#DB2777",
          orange: "#F97316",
          apricot: "#FB923C",
          deepOrange: "#EA580C",
        },
        semantic: {
          emerald: "#10B981",
          amber: "#F59E0B",
          rose: "#E11D48",
          pink: "#F43F8C",
          orange: "#F97316",
          stone: "#8A7B78",
        },
      },
      fontFamily: {
        display: ["var(--font-plus-jakarta)", "system-ui", "sans-serif"],
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
