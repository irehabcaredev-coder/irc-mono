'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { ApiError } from '@/lib/apiClient'

/** True once an admin token exists; otherwise sends the visitor to the sign-in page */
export default function useAdminGuard() {
  const router = useRouter()
  const [ready, setReady] = useState(false)
  useEffect(() => {
    if (!localStorage.getItem('admin_token')) router.replace('/admin/login')
    else setReady(true)
  }, [router])
  return ready
}

export const errorText = (err, fallback = 'Something went wrong. Please try again.') => (err instanceof ApiError || err?.message ? err.message : fallback)
