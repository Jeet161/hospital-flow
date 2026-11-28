import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        teal: {
          50: "#f0fdfa",
          100: "#ccfbf1",
          200: "#99f6e4",
          300: "#5eead4",
          400: "#2dd4bf",
          500: "#14b8a6",
          600: "#0d9488",
          700: "#0f766e",
          800: "#0B7A66", // Pitch deck primary deep teal
          900: "#14342F", // Dark green headers / text
          950: "#081c19",
        },
        amber: {
          50: "#fffbeb",
          100: "#fef3c7",
          200: "#fde68a",
          300: "#fcd34d",
          400: "#fbbf24",
          500: "#f59e0b",
          600: "#d97706",
          700: "#B45309", // Warm amber accent
          800: "#92400e",
          900: "#78350f",
        },
        mint: {
          50: "#F1F7F5", // Pitch deck soft mint background
          100: "#e2eee9",
          200: "#c5ddd3",
        },
      },
    },
  },
  plugins: [],
};
export default config;
