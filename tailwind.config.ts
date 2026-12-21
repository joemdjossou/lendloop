import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: { 50: "#eefbf3", 100: "#d6f5e1", 500: "#1f9d55", 600: "#178246", 700: "#136a3a" },
      },
    },
  },
  plugins: [],
} satisfies Config;
