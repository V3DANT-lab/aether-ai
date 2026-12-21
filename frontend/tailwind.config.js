/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        aether: {
          blue: '#0A6CFF',
          cyan: '#19E3FF',
          navy: '#030A18',
          deep: '#01040A',
          panel: '#020B1C',
        },
      },
      fontFamily: {
        display: ['Orbitron', 'Rajdhani', 'sans-serif'],
        body: ['Rajdhani', 'Segoe UI', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
