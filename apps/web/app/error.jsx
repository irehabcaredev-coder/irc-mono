'use client'

import { useEffect } from 'react'
import { logError } from '@/lib/errorLogger'

/**
 * Shown instead of the bare "Application error" page when something on a screen breaks. The error is sent to our
 * error log (the same one the rest of the site uses) so a report from a user can be traced.
 */
export default function Error({ error, reset }) {
  useEffect(() => {
    logError('react_error', error, { errorType: 'react_error', severity: 'error' })
  }, [error])

  return (
    <main className="flex min-h-screen items-center justify-center bg-page px-4">
      <div className="w-full max-w-[440px] rounded-card border border-line bg-surface p-6 text-center sm:p-8">
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink">Something went wrong</h1>
        <p className="mt-3 text-[15px] leading-[1.5] text-body">
          This page could not be shown. Please try again. If it keeps happening, go back to the home page and sign in again.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => reset()}
            className="min-h-[48px] rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex min-h-[48px] items-center justify-center rounded-control border border-line-strong bg-surface px-5 text-[14px] font-semibold text-ink hover:bg-subtle"
          >
            Go to home page
          </a>
        </div>
        {error?.digest && <p className="mt-5 text-[12px] text-muted">Reference: {error.digest}</p>}
      </div>
    </main>
  )
}
