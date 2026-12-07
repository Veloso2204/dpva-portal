/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ["./src/**/*.{html,ts}"],
  theme: {
    extend: {
      colors: {
        navy: {
          950: "#060b16",
          900: "#0a1122",
          800: "#0f1a30",
          700: "#152443",
          600: "#1c3160"
        },
        gold: {
          400: "#f5d485",
          500: "#e6b64c",
          600: "#c8952b"
        }
      },
      fontFamily: {
        sans: ["Inter", "Segoe UI", "system-ui", "sans-serif"],
        display: ["Oswald", "Inter", "sans-serif"]
      }
    }
  },
  plugins: []
};
