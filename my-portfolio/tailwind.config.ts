import type { Config } from 'tailwindcss'

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        // Design accent tokens
        mag: '#ff5cb6',
        vio: '#c44dff',
        pur: '#9c5dff',
        // Background tokens
        bg0: '#0e0a14',
        bg1: '#15101e',
        bg2: '#1d1729',
        // Legacy — keep for backward compat with existing pages
        purple: {
          400: '#C084FC',
          500: '#A855F7',
        },
        pink: {
          400: '#F472B6',
          500: '#EC4899',
        },
        // Live Ledger tokens
        bull: '#4ade80',
        bear: '#f87171',
        llAmber: '#eab308',
        llData: '#7dd3fc',
        llBg0: '#1c1e22',
        llBg1: '#24272c',
        llBg2: '#2c3036',
      },
      fontFamily: {
        display: ['var(--font-display)', 'Anton', 'Helvetica Neue', 'sans-serif'],
        mono:    ['var(--font-mono)', 'IBM Plex Mono', 'ui-monospace', 'monospace'],
        ledgerDisplay: ['var(--font-ledger-display)', 'Georgia', 'serif'],
      },
      backgroundImage: {
        'gradient-radial': 'radial-gradient(var(--tw-gradient-stops))',
        'gradient-conic':  'conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))',
        'grad-name': 'linear-gradient(90deg, #ff5cb6 0%, #c44dff 60%, #9c5dff 100%)',
      },
    },
  },
  plugins: [],
}

export default config
