import { SITE_URL } from '@/lib/blogApi'

// The test site (built with NEXT_PUBLIC_APP_ENV=preprod) must never be indexed: it would compete with the real one.
export default function robots() {
  if (process.env.NEXT_PUBLIC_APP_ENV === 'preprod') return { rules: { userAgent: '*', disallow: '/' } }
  return {
    rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/dashboard', '/onboarding', '/upload', '/meeting', '/auth'] },
    sitemap: `${SITE_URL}/sitemap.xml`,
  }
}
