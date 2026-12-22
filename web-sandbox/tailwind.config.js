/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ricePaper: '#F6F2EA',
        ink: '#181A1F',
        sealVermilion: '#C8282B',
        crimsonAccent: '#AA202A',
        parchment: '#E9CCB2',
        cloudBorder: '#D8CEBE',
      },
      fontFamily: {
        serif: ['"Cormorant Garamond"', 'Georgia', 'serif'],
        sans: ['"Be Vietnam Pro"', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
