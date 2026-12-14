import { Literata } from 'next/font/google'

export const articleFont = Literata({
  subsets: ['latin', 'cyrillic'],
  style: ['normal', 'italic'],
  display: 'swap',
  variable: '--font-article',
  adjustFontFallback: false,
  fallback: ['Georgia', 'serif'],
})
