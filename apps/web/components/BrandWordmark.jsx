'use client'

import { BRAND_NAME } from '@/lib/brand'

/**
 * BrandWordmark component - renders the official iRehabCare logo everywhere.
 * On dark backgrounds (variant="dark"), wraps in a subtle white pill so the
 * navy & burgundy brand colors remain crisp and legible.
 */
export default function BrandWordmark({
  size = 'lg',
  className = '',
  variant = 'light',
}) {
  const heightClasses = {
    sm: 'h-6',
    md: 'h-7',
    lg: 'h-8 sm:h-9',
    xl: 'h-10 sm:h-11',
  }

  const heightCls = heightClasses[size] || heightClasses.lg

  if (variant === 'dark') {
    return (
      <span className={`inline-flex items-center rounded-lg bg-white px-3.5 py-2 ${className}`}>
        <img
          src="/logo.webp"
          width="400"
          height="90"
          alt={BRAND_NAME}
          className={`${heightCls} w-auto object-contain select-none`}
        />
      </span>
    )
  }

  return (
    <span className={`inline-flex items-center ${className}`}>
      <img
        src="/logo.webp"
        width="400"
        height="90"
        alt={BRAND_NAME}
        className={`${heightCls} w-auto object-contain select-none`}
      />
    </span>
  )
}
