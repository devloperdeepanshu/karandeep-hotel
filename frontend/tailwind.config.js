/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        burgundy: {
          DEFAULT: '#651C32',
          deep: '#651C32',
          dark: '#3B1020',
          light: '#7E2742',
        },
        wine: '#3B1020',
        gold: {
          DEFAULT: '#C8A66A',
          champagne: '#C8A66A',
          soft: '#DFC79A',
          muted: '#9D7E4A',
        },
        ivory: '#F8F4EC',
        cream: '#EEE5D8',
        charcoal: '#24201F',
      },
      fontFamily: {
        serif: ['"Fraunces"', '"Nunito"', 'system-ui', 'sans-serif'],
        sans: ['"Nunito"', '"Plus Jakarta Sans"', 'system-ui', 'sans-serif'],
      },
      boxShadow: {
        luxury: '0 20px 45px -16px rgba(59, 16, 32, 0.18)',
        card: '0 10px 28px -10px rgba(36, 32, 31, 0.10)',
      },
    },
  },
  plugins: [],
};
