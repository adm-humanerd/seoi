/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./*.{js,ts,jsx,tsx}",
    "./components/**/*.{js,ts,jsx,tsx}",
    "./pages/**/*.{js,ts,jsx,tsx}",
    "./contexts/**/*.{js,ts,jsx,tsx}",
    "./services/**/*.{js,ts,jsx,tsx}",
    "./utils/**/*.{js,ts,jsx,tsx}",
    "./types/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          sage: '#97A07C',   // Primary
          red: '#D13024',    // Secondary
          black: '#313A41',  // Black
          light: '#F2F4EF',  // Background
        }
      },
      fontFamily: {
        sans: ['Pretendard', 'sans-serif'],
      },
      typography: {
        DEFAULT: {
          css: {
            maxWidth: '100ch', // Prevent too narrow prose
          },
        },
      },
    },
  },
  plugins: [
    require('@tailwindcss/typography'),
  ],
}