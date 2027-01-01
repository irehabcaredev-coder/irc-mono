'use client'

import { Suspense, useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorChatInterface from '@/components/doctor/DoctorChatInterface'
import AiOffNotice from '@/components/AiOffNotice'
import { useAiStatus } from '@/hooks/useAiStatus'

function AIChatContent() {
  const router = useRouter()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [isHydrated, setIsHydrated] = useState(false)
  const ai = useAiStatus()

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated || doctorAuth.isAuthed) return
    if (!localStorage.getItem('doctor_token')) router.push('/auth')
  }, [isHydrated, doctorAuth.isAuthed, router])

  if (!isHydrated) return null

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen px-4 sm:px-6 lg:ml-64 lg:px-8">
        {ai.chat ? (
          <DoctorChatInterface />
        ) : (
          !ai.loading && (
            <div className="pt-14 lg:pt-0">
              <AiOffNotice>Your appointments, patients and notes work as usual.</AiOffNotice>
            </div>
          )
        )}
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
