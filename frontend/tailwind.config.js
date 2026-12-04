/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#080808', // main background
        surface: '#121212', // secondary background
        card: '#1A1A1A',
        line: '#292929',
        brand: { DEFAULT: '#FF1744', dark: '#B00020' },
        muted: '#A1A1AA',
      },
      fontFamily: { sans: ['Cairo', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      boxShadow: {
        glow: '0 0 0 1px rgba(255,23,68,.45), 0 0 22px rgba(255,23,68,.22)',
        'glow-sm': '0 0 14px rgba(255,23,68,.25)',
      },
    },
  },
  plugins: [],
};