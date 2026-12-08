'use client'

import { useEffect, useState } from 'react'

function getApiBase() {
  const envUrl =
    process.env.NEXT_PUBLIC_BASE_ENDPOINT ||
    process.env.NEXT_PUBLIC_API_URL ||
    process.env.NEXT_PUBLIC_BASE_URL ||
    'http://localhost:8000'

  if (typeof window !== 'undefined') {
    try {
      const url = new URL(envUrl)
      if (
        (url.hostname === 'localhost' || url.hostname === '127.0.0.1') &&
        window.location.hostname !== 'localhost' &&
        window.location.hostname !== '127.0.0.1'
      ) {
        url.hostname = window.location.hostname
        return url.origin
      }
    } catch (_) {}
  }
  return envUrl.replace(/\/$/, '')
}

export function resolveAvatarUrl(src) {
  if (!src) return null
  if (/^(https?:|blob:|data:)/i.test(src)) return src
  if (src.startsWith('/')) return `${getApiBase()}${src}`
  return `${getApiBase()}/${src}`
}

function initialsFrom(name = '', fallback = 'U') {
  const cleaned = String(name || '')
    .replace(/^(dr|prof)\.?\s+/i, '')
    .trim()
  const parts = cleaned.split(/\s+/).filter(Boolean)
  if (parts.length === 0) return fallback
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

const SIZES = {
  sm: 'h-10 w-10 text-[14px]',
  md: 'h-11 w-11 text-[15px]',
  lg: 'h-12 w-12 text-[16px]',
  xl: 'h-14 w-14 text-[18px]',
  '2xl': 'h-20 w-20 text-[24px]',
}

/**
 * Circular profile photo with a clean initials fallback matching DESIGN.md.
 */
export default function Avatar({ src, name = '', fallback = 'U', size = 'lg', className = '' }) {
  const resolved = resolveAvatarUrl(src)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    setFailed(false)
  }, [resolved])

  const sizeCls = SIZES[size] || SIZES.lg

  if (resolved && !failed) {
    return (
      <img
        src={resolved}
        alt={name ? `${name} profile photo` : 'Profile photo'}
        onError={() => setFailed(true)}
        className={`${sizeCls} shrink-0 rounded-full border border-line bg-subtle object-cover ${className}`}
      />
    )
  }

  return (
    <span
      className={`${sizeCls} inline-flex shrink-0 items-center justify-center rounded-full bg-primary-light font-heading font-semibold text-primary ${className}`}
      aria-hidden="true"
    >
      {initialsFrom(name, fallback)}
    </span>
  )
}
