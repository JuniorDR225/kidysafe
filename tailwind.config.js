/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: '#2563eb', // blue-600
          dark: '#1d4ed8', // blue-700
          light: '#60a5fa', // blue-400
        },
        success: '#22c55e', // green-500
        alert: '#ef4444', // red-500
      },
    },
  },
  plugins: [],
}
