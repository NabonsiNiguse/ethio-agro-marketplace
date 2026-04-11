/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        border: "hsl(40 20% 85%)",
        background: "hsl(40 33% 98%)",
        foreground: "hsl(20 20% 20%)",
        primary: {
          DEFAULT: "hsl(110 40% 40%)",
          foreground: "hsl(0 0% 100%)",
        },
        secondary: {
          DEFAULT: "hsl(35 90% 50%)",
          foreground: "hsl(0 0% 100%)",
        },
      },
    },
  },
  plugins: [],
}