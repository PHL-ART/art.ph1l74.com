import type { Metadata } from 'next'
import { Manrope, Montserrat, Lora } from 'next/font/google'
import '@/styles/globals.css'
import { StoragePreferencesProvider } from '@/shared/ui/StoragePreferences'
import { restoreThemeScript } from '@/shared/lib/browserStorage'
import { getPublicUrl, SITE_DESCRIPTION, SITE_NAME } from '@/shared/lib/publicMetadata'

const manrope = Manrope({
  subsets: ['latin', 'cyrillic'],
  weight: ['700'],
  variable: '--font-display',
})

const montserrat = Montserrat({
  subsets: ['latin', 'cyrillic'],
  variable: '--font-nav',
})

const lora = Lora({
  subsets: ['latin', 'cyrillic'],
  style: ['italic'],
  variable: '--font-editorial',
})

export const metadata: Metadata = {
  metadataBase: getPublicUrl('/'),
  title: SITE_NAME,
  description: SITE_DESCRIPTION,
  icons: {
    icon: { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    apple: { url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' },
  },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ru" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: restoreThemeScript,
          }}
        />
      </head>
      <body
        className={`${manrope.variable} ${montserrat.variable} ${lora.variable}`}
      >
        <StoragePreferencesProvider>{children}</StoragePreferencesProvider>
      </body>
    </html>
  )
}
