'use client'

import { useState } from 'react'

/**
 * A password box with a Show / Hide button, so people can check what they typed. Takes the same props as an <input>;
 * `className` styles the box (room is kept on the right for the button).
 */
export default function PasswordInput({ className = '', ...props }) {
  const [visible, setVisible] = useState(false)
  return (
    <div className="relative">
      <input {...props} type={visible ? 'text' : 'password'} className={`${className} pr-16`} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex min-w-[56px] items-center justify-center rounded-r-control px-3 text-[13px] font-semibold text-primary hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  )
}
