/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primario: '#B70000',
        secundario: '#000000',
        dorado: '#B59814',
        blanco: '#FFFFFF',
        gris10: '#E5E7EB',
        gris30: '#9E9E9E',
        gris50: '#616161',
        aceptado: '#28A745',
        alertaAmarilla: '#FFC107',
        azul: '#007BFF',
        negado: '#DC3545',
      },
      fontSize: {
        h1: ['24px', { lineHeight: '1.2', fontWeight: '700' }],
        h2: ['16px', { lineHeight: '1.3', fontWeight: '700' }],
        h3: ['14px', { lineHeight: '1.35', fontWeight: '700' }],
        title: ['20px', { lineHeight: '1.25', fontWeight: '700' }],
        labelLarge: ['16px', { lineHeight: '1.3', fontWeight: '500' }],
        labelMedium: ['14px', { lineHeight: '1.35', fontWeight: '500' }],
        labelSmall: ['12px', { lineHeight: '1.35', fontWeight: '500' }],
        body: ['14px', { lineHeight: '1.5', fontWeight: '400' }],
        small: ['12px', { lineHeight: '1.4', fontWeight: '400' }],
      },
      keyframes: {
        'fade-in': {
          '0%': { opacity: '0' },
          '100%': { opacity: '1' },
        },
        'scale-in': {
          '0%': { opacity: '0', transform: 'scale(0.96)' },
          '100%': { opacity: '1', transform: 'scale(1)' },
        },
        'slide-up': {
          '0%': { opacity: '0', transform: 'translateY(6px) scale(0.98)' },
          '100%': { opacity: '1', transform: 'translateY(0) scale(1)' },
        },
        'slide-in-right': {
          '0%': { opacity: '0', transform: 'translateX(16px)' },
          '100%': { opacity: '1', transform: 'translateX(0)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-in': 'fade-in 0.18s ease-out both',
        'scale-in': 'scale-in 0.18s ease-out both',
        'slide-up': 'slide-up 0.15s ease-out both',
        'slide-in-right': 'slide-in-right 0.25s ease-out both',
        'shimmer': 'shimmer 2s linear infinite',
      },
      transitionTimingFunction: {
        'spring': 'cubic-bezier(0.34, 1.56, 0.64, 1)',
      },
    },
  },
  plugins: [],
};
