import type { Config } from 'tailwindcss'

// Channel triplets, not hex: `<alpha-value>` is what keeps opacity modifiers
// like `bg-primary/10` working. The values live in globals.css.
const token = (name: string) => `rgb(var(--${name}) / <alpha-value>)`

const config: Config = {
  content: ['./src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        background: token('background'),
        surface: token('surface'),
        'surface-hover': token('surface-hover'),
        'surface-selected': token('surface-selected'),
        foreground: token('foreground'),
        body: token('body'),
        muted: token('muted'),
        faint: token('faint'),
        border: token('border'),
        'border-strong': token('border-strong'),
        'border-subtle': token('border-subtle'),
        primary: token('primary'),
        accent: token('accent'),
        danger: token('danger')
      },
      keyframes: {
        flicker: {
          '0%, 19.999%, 22%, 62.999%, 64%, 64.999%, 70%, 100%': {
            opacity: '0.99',
            filter:
              'drop-shadow(0 0 1px rgba(252, 211, 77)) drop-shadow(0 0 15px rgba(245, 158, 11)) drop-shadow(0 0 1px rgba(252, 211, 77))'
          },
          '20%, 21.999%, 63%, 63.999%, 65%, 69.999%': {
            opacity: '0.4',
            filter: 'none'
          }
        },
        shimmer: {
          '0%': {
            backgroundPosition: '-700px 0'
          },
          '100%': {
            backgroundPosition: '700px 0'
          }
        },
        'toast-in': {
          '0%': {
            opacity: '0',
            transform: 'translateY(0.5rem)'
          },
          '100%': {
            opacity: '1',
            transform: 'translateY(0)'
          }
        }
      },
      animation: {
        flicker: 'flicker 3s linear infinite',
        shimmer: 'shimmer 1.3s linear infinite',
        'toast-in': 'toast-in 150ms ease-out'
      }
    }
  },
  plugins: [require('@tailwindcss/forms')]
}
export default config
