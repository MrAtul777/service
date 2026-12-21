import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#1c1a17",
        stone: { 50: "#faf8f5", 100: "#f3efe9", 200: "#e7e1d8", 300: "#d6cdc0", 500: "#8a8073", 700: "#4a443c" },
        brass: { 500: "#a8874a", 600: "#8c6f3a" },
      },
      fontFamily: {
        serif: ["Georgia", "Cambria", "Times New Roman", "serif"],
      },
    },
  },
  plugins: [],
};
export default config;
