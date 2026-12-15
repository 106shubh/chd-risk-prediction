/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Inter", "system-ui", "-apple-system", "sans-serif"],
        mono: ["JetBrains Mono", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      colors: {
        canvas: "#F7F8F7",
        surface: "#FFFFFF",
        navy: {
          DEFAULT: "#0F1E36",
          700: "#1E3354",
          500: "#475569",
          400: "#64748B",
        },
        teal: {
          DEFAULT: "#0F766E",
          600: "#0D9488",
          100: "#CCFBF1",
          50: "#F0FDFA",
        },
        amber: {
          DEFAULT: "#B45309",
          100: "#FEF3C7",
          50: "#FFFBEB",
        },
        riskred: {
          DEFAULT: "#B91C1C",
          100: "#FEE2E2",
          50: "#FEF2F2",
        },
      },
      boxShadow: {
        card: "0 1px 2px 0 rgba(15, 30, 54, 0.04), 0 1px 3px 0 rgba(15, 30, 54, 0.03)",
        elevated: "0 4px 14px -2px rgba(15, 30, 54, 0.08)",
      },
    },
  },
  plugins: [],
};
