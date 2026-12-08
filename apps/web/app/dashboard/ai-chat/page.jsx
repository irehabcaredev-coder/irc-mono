'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorChatInterface from '@/components/doctor/DoctorChatInterface'
import DoctorAITools from '@/components/doctor/DoctorAITools'

function AIChatContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [isHydrated, setIsHydrated] = useState(false)
  const initialMode = searchParams.get('mode') === 'tools' ? 'tools' : 'chat'
  const initialTool = searchParams.get('tool') || 'soap'
  const [mode, setMode] = useState(initialMode)

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated || doctorAuth.isAuthed) return
    if (!localStorage.getItem('doctor_token')) router.push('/auth')
  }, [isHydrated, doctorAuth.isAuthed, router])

  if (!isHydrated) return null

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen px-4 pt-16 sm:px-6 lg:ml-64 lg:px-8 lg:pt-4">
        <div className="mx-auto mb-3 flex max-w-[980px] flex-wrap items-center justify-between gap-3">
          <h1 className="text-[22px] font-bold leading-[1.2] text-ink">Ask AI</h1>
          <div role="tablist" aria-label="AI workspace mode" className="inline-flex rounded-control border border-line bg-surface p-1">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'chat'}
              onClick={() => setMode('chat')}
              className={`min-h-[36px] rounded-control px-3.5 text-[13px] font-semibold transition-colors ${
                mode === 'chat' ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
              }`}
            >
              Chat
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'tools'}
              onClick={() => setMode('tools')}
              className={`min-h-[36px] rounded-control px-3.5 text-[13px] font-semibold transition-colors ${
                mode === 'tools' ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
              }`}
            >
              Clinical tools
            </button>
          </div>
        </div>
        {mode === 'tools' ? <DoctorAITools initialTool={initialTool} /> : <DoctorChatInterface />}
      </div>
    </div>
  )
}

export default function DoctorAIChatPage() {
  return (
    <Suspense fallback={null}>
      <AIChatContent />
    </Suspense>
  )
}
