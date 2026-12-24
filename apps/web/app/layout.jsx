import './globals.css'
import { Inter, Manrope } from 'next/font/google'
import { Providers } from './providers'
import { BRAND_NAME } from '@/lib/brand'
import ErrorLoggerInit from '@/components/ErrorLoggerInit'
import Analytics from '@/components/Analytics'
import EnvBadge from '@/components/EnvBadge'

// Self-hosted at build time: visitors' browsers never contact Google for fonts. Variable fonts, so weights like 650 are real.
// Indian-script text (Hindi, Tamil, ...) falls back to the device's own fonts, which every phone and computer includes.
const inter = Inter({ subsets: ['latin'], variable: '--font-body', display: 'swap' })
const manrope = Manrope({ subsets: ['latin'], variable: '--font-heading', display: 'swap' })

export const metadata = {
  // Each part of the site names itself in the browser tab: "Find a specialist - iRehabCare"
  title: { default: `${BRAND_NAME} - Audiology & Speech Care Network`, template: `%s - ${BRAND_NAME}` },
  description: 'Find verified audiologists and speech-language pathologists near you',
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


