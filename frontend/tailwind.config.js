/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'sans-serif'],
        display: ['Plus Jakarta Sans', 'Inter', 'system-ui', 'sans-serif'],
      },
      colors: {
        navy: {
          50: '#eef4fb',
          100: '#d5e4f5',
          200: '#adc9eb',
          300: '#7ca7de',
          400: '#4982ce',
          500: '#2764b6',
          600: '#1c4d92',
          700: '#163d75',
          800: '#133360',
          900: '#0f294a',
          950: '#091b33',
        },
        medical: {
          cyan: '#06B6D4',
          teal: '#0D9488',
        },
      },
    },
  },
  plugins: [],
};
