/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,html}"],
  theme: {
    extend: {
      colors: {
        background: "#f8fafc",
        foreground: "#0f172a",
        card: "#ffffff",
        border: "#e2e8f0",
        input: "#ffffff",
        muted: {
          DEFAULT: "#f1f5f9",
          foreground: "#64748b",
        },
        primary: {
          DEFAULT: "#18181b",
          foreground: "#ffffff",
        },
        ink: {
          950: "#0f172a",
          900: "#111827",
          850: "#1f2937",
          800: "#334155",
        },
        signal: {
          ok: "#2563eb",
          warn: "#f59e0b",
          error: "#dc2626",
        },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "SFMono-Regular", "Consolas", "monospace"],
      },
    },
  },
  plugins: [],
};
