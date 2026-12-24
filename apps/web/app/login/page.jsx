'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import AuthModal from '@/components/patients/AuthModal'
import BrandWordmark from '@/components/BrandWordmark'
import { usePatientStore } from '@/store/usePatientStore'
import { readPendingSignup } from '@/lib/pendingSignup.mjs'
import HelpLink from '@/components/HelpLink'
import { takeSignedOut } from '@/lib/signedOut.mjs'

// What the visitor was doing when they were asked to log in
function loginReason(action) {
  if (!action) return null
  const who = action.doctorName || 'this specialist'
  const start = 'Log in, or create a free account,'
  switch (action.type) {
    case 'REQUEST': return `${start} to request an appointment with ${who}.`
    case 'CALL':
    case 'WHATSAPP': return `${start} to contact ${who}.`
    case 'SAVE': return `${start} to save ${who} to your list.`
    case 'PROFILE': return `${start} to see ${who}'s full profile.`
    default: return null
  }
}

// Only ever send people to a page on this site
const safeNext = (value) => (value && value.startsWith('/') && !value.startsWith('//') ? value : '/patients')

function LoginScreen() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const setAuthMode = usePatientStore((state) => state.setAuthMode)
  const pendingAction = usePatientStore((state) => state.pendingAction)
  const reason = loginReason(pendingAction)
  const next = safeNext(searchParams.get('next'))
  const mode = searchParams.get('mode')

  // Signed out by the server (a password change, or a login that ran out): say so
  const [signedOut, setSignedOut] = useState('')
  useEffect(() => {
    const message = takeSignedOut()
    if (message) setSignedOut(message)
  }, [])

  // Open on the right tab, whatever the store remembered from last time (unless a sign-up is waiting for its code)
  useEffect(() => {
    if (readPendingSignup('patient')) return
    setAuthMode(mode === 'register' ? 'register' : 'login')
  }, [mode, setAuthMode])

  // Signed in (just now, or already): go to the next screen
  useEffect(() => {
    if (isAuthed) router.replace(next)
  }, [isAuthed, next, router])

  return (
    <div className="min-h-screen bg-page px-4 pb-16 pt-6 sm:px-6">
      <header className="mx-auto flex h-12 max-w-[1160px] items-center">
        <Link href="/" className="rounded-control" aria-label="iRehabCare home">
          <BrandWordmark size="lg" />
        </Link>
      </header>
      <main className="mx-auto mt-8 flex flex-col items-center sm:mt-12">
        {signedOut && (
          <p role="status" className="mb-4 w-full max-w-[440px] rounded-card bg-warning-light px-4 py-3 text-[15px] text-warning-text">
            {signedOut}
          </p>
        )}
        {reason && (
          <p role="status" className="mb-4 w-full max-w-[440px] rounded-card border border-primary/30 bg-primary-light px-4 py-3 text-[15px] text-ink">
            {reason} After that, you will come straight back to this specialist.
          </p>
        )}
        <AuthModal variant="page" />
        <HelpLink className="mt-6 max-w-[440px]" />
      </main>
    </div>
  )
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginScreen />
    </Suspense>
  )
}
