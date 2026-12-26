/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Production builds drop console.log/info/debug so no debug output (tokens, user data) reaches users' consoles.
  // Errors and warnings stay.
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production' ? { exclude: ['error', 'warn'] } : false,
  },
  // Local testing only: with DEV_API_PROXY set, /_api/* is forwarded to that API, so the browser sees one origin and
  // the API's CORS rules (which only allow the real sites) never come into play. Unset in every real deployment.
  async rewrites() {
    return process.env.DEV_API_PROXY
      ? [{ source: '/_api/:path*', destination: `${process.env.DEV_API_PROXY}/:path*` }]
      : []
  },
  // The logo and brand pictures change rarely: browsers keep them for a day and refresh quietly after that, instead of
  // asking the server again on every visit (files in /public are otherwise sent with max-age=0).
  async headers() {
    const keep = [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }]
    return [
      { source: '/logo.webp', headers: keep },
      { source: '/logo.png', headers: keep },
      { source: '/brand/:path*', headers: keep },
    ]
  },
  // New-lead emails sent before the link was fixed point at /doctor/leads
  async redirects() {
    return [{ source: '/doctor/leads', destination: '/dashboard/leads', permanent: true }]
  },
}

module.exports = nextConfig
