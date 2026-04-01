/** @type {import('tailwindcss').Config} */
/**
 * Tokens semánticos: colores desde variables CSS (`src/styles/index.css`).
 * Espaciado tipográfico y sombras: ver `frontend/docs/bloque-b-tokens.md`.
 */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: 'rgb(var(--color-primary) / <alpha-value>)',
          hover: 'rgb(var(--color-primary-hover) / <alpha-value>)',
          foreground: 'rgb(var(--color-primary-fg) / <alpha-value>)',
          soft: 'rgb(var(--color-primary-soft) / <alpha-value>)',
          'soft-fg': 'rgb(var(--color-primary-soft-fg) / <alpha-value>)',
        },
        surface: {
          DEFAULT: 'rgb(var(--color-surface) / <alpha-value>)',
          muted: 'rgb(var(--color-surface-muted) / <alpha-value>)',
          inverse: 'rgb(var(--color-surface-inverse) / <alpha-value>)',
        },
        border: {
          DEFAULT: 'rgb(var(--color-border) / <alpha-value>)',
          strong: 'rgb(var(--color-border-strong) / <alpha-value>)',
          subtle: 'rgb(var(--color-border-subtle) / <alpha-value>)',
        },
        foreground: {
          DEFAULT: 'rgb(var(--color-foreground) / <alpha-value>)',
          secondary: 'rgb(var(--color-foreground-secondary) / <alpha-value>)',
          muted: 'rgb(var(--color-foreground-muted) / <alpha-value>)',
          subtle: 'rgb(var(--color-foreground-subtle) / <alpha-value>)',
        },
        danger: {
          DEFAULT: 'rgb(var(--color-danger) / <alpha-value>)',
          bg: 'rgb(var(--color-danger-bg) / <alpha-value>)',
          border: 'rgb(var(--color-danger-border) / <alpha-value>)',
          text: 'rgb(var(--color-danger-text) / <alpha-value>)',
        },
        warning: {
          bg: 'rgb(var(--color-warning-bg) / <alpha-value>)',
          border: 'rgb(var(--color-warning-border) / <alpha-value>)',
          text: 'rgb(var(--color-warning-text) / <alpha-value>)',
        },
        success: {
          bg: 'rgb(var(--color-success-bg) / <alpha-value>)',
          border: 'rgb(var(--color-success-border) / <alpha-value>)',
          text: 'rgb(var(--color-success-text) / <alpha-value>)',
        },
        ring: {
          focus: 'rgb(var(--color-ring) / <alpha-value>)',
        },
      },
      spacing: {
        /** Bloque entre secciones (32px) */
        section: '2rem',
        /** Entre secciones amplias (40px) */
        'section-lg': '2.5rem',
        /** Padding compacto (12px) */
        compact: '0.75rem',
      },
      fontSize: {
        /** Título de página (h1 principal) */
        'page-title': ['1.25rem', { lineHeight: '1.75rem' }],
        /** Título de sección / card (h2) */
        'section-title': ['1rem', { lineHeight: '1.5rem' }],
        /** Cuerpo estándar en UI densa */
        body: ['0.875rem', { lineHeight: '1.5rem' }],
        /** Leyendas, ayudas, tablas secundarias */
        caption: ['0.75rem', { lineHeight: '1.25rem' }],
      },
      borderRadius: {
        /** Tarjetas, paneles, bloques grandes */
        card: '0.5rem',
        /** Botones, inputs, alertas compactas */
        control: '0.375rem',
      },
      boxShadow: {
        /** Tarjetas y superficies elevadas levemente (equiv. shadow-sm) */
        card: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
        /** Énfasis mayor (p. ej. login) */
        elevated: '0 4px 6px -1px rgb(0 0 0 / 0.1), 0 2px 4px -2px rgb(0 0 0 / 0.1)',
      },
    },
  },
  plugins: [],
}
