/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ivory: '#F9F5EC',
        sand: {
          50: '#FDFBF6',
          100: '#F1E9D8',
          200: '#E7DBC2',
          300: '#D4C29F',
          400: '#B8A27A',
        },
        // Midnight Navy Editorial Palette
        burgundy: {
          50: '#F0F4F9',
          100: '#DCE5F0',
          200: '#B9CBE0',
          500: '#23436E',
          600: '#163055',
          700: '#0E223D',
          800: '#081526',
          900: '#050D1A',
        },
        // Exact Hot-Foil Gold from the Walima Card
        gold: {
          50: '#FCF8EE',
          100: '#F4E6C2',
          200: '#E2C785',
          400: '#CEAC5E',
          500: '#BD9748',
          600: '#9B742A',
          700: '#8C6A2A',
        },
      },
      fontFamily: {
        serif: ['"Playfair Display"', 'Georgia', 'Cambria', 'serif'],
        display: ['"Cinzel"', 'Georgia', 'serif'],
        sans: ['"Plus Jakarta Sans"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      boxShadow: {
        soft: '0 2px 12px -2px rgba(8, 21, 38, 0.07), 0 1px 4px -1px rgba(8, 21, 38, 0.04)',
        card: '0 6px 26px -6px rgba(8, 21, 38, 0.14)',
      },
    },
  },
  plugins: [],
};
