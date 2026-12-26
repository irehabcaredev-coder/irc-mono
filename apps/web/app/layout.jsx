import './globals.css'
import { Inter, Manrope } from 'next/font/google'
import { Providers } from './providers'
import { BRAND_NAME } from '@/lib/brand'
import ErrorLoggerInit from '@/components/ErrorLoggerInit'
import Analytics from '@/components/Analytics'
import EnvBadge from '@/components/EnvBadge'
import { SITE_URL } from '@/lib/blogApi'

// Self-hosted at build time: visitors' browsers never contact Google for fonts. Variable fonts, so weights like 650 are real.
// Indian-script text (Hindi, Tamil, ...) falls back to the device's own fonts, which every phone and computer includes.
const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const manrope = Manrope({ subsets: ['latin'], variable: '--font-heading', display: 'swap' })

export const viewport = { themeColor: '#285AE8' }

export const metadata = {
  metadataBase: new URL(SITE_URL),
  // Each part of the site names itself in the browser tab: "Find a specialist - iRehabCare"
  title: { default: `${BRAND_NAME} - Audiology & Speech Care Network`, template: `%s - ${BRAND_NAME}` },
  description: 'Find verified audiologists and speech-language pathologists near you',
  // Shown when a page is shared and has no picture of its own
  openGraph: { siteName: BRAND_NAME, type: 'website', images: [{ url: '/brand/og-default.png', width: 1200, height: 630, alt: BRAND_NAME }] },
  twitter: { card: 'summary_large_image', images: ['/brand/og-default.png'] },
  // The test site is never indexed (see app/robots.js)
  ...(process.env.NEXT_PUBLIC_APP_ENV === 'preprod' ? { robots: { index: false, follow: false } } : {}),
}

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${inter.variable} ${manrope.variable}`}>
      <body>
        <ErrorLoggerInit />
        <Providers>{children}</Providers>
        <Analytics />
        <EnvBadge />
      </body>
    </html>
  )
}


