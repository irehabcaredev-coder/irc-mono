'use client'

import { useEffect } from 'react'
import { logError } from '@/lib/errorLogger'

/**
 * The last safety net: used when the page layout itself breaks, so it brings its own <html> and plain styles
 * (the site's stylesheet may not have loaded).
 */
export default function GlobalError({ error, reset }) {
  useEffect(() => {
    logError('react_error', error, { errorType: 'react_error', severity: 'error' })
  }, [error])

  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#F5F7FB', color: '#17243A', fontFamily: 'Inter, system-ui, sans-serif' }}>
        <main style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <div style={{ maxWidth: 440, width: '100%', background: '#fff', border: '1px solid #E2E8F0', borderRadius: 12, padding: 28, textAlign: 'center' }}>
            <h1 style={{ fontSize: 24, margin: 0 }}>Something went wrong</h1>
            <p style={{ marginTop: 12, lineHeight: 1.5, color: '#475569' }}>
              The site could not be shown. Please try again. If it keeps happening, come back in a few minutes.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{ marginTop: 20, minHeight: 48, padding: '0 20px', border: 0, borderRadius: 8, background: '#285AE8', color: '#fff', fontSize: 14, fontWeight: 600, cursor: 'pointer' }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  )
}
