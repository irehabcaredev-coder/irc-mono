'use client'

import { usePathname, useRouter } from 'next/navigation'
import { Sparkles } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { useDoctorStore } from '@/store/useDoctorStore'

export default function FloatingAIButton() {
  const pathname = usePathname()
  const router = useRouter()
  const setActiveTab = usePatientStore((s) => s.setActiveTab)
  const isPatientAuthed = usePatientStore((s) => s.isAuthed)
  const openAuthModal = usePatientStore((s) => s.openAuthModal)
  const isDoctorAuthed = useDoctorStore((s) => s.doctorAuth?.isAuthed)

  // Hide on video calls or when already on the Doctor AI Assistant page
  if (!pathname || pathname.startsWith('/meeting') || pathname.startsWith('/dashboard/ai-chat')) {
    return null
  }

  const handleClick = () => {
    if (pathname.startsWith('/dashboard') || isDoctorAuthed) {
      router.push('/dashboard/ai-chat')
      return
    }
    if (isPatientAuthed) {
      setActiveTab('CHAT_AI')
      if (pathname !== '/patients') {
        router.push('/patients')
      }
      return
    }
    // Unauthenticated visitor: open patients page and prompt sign-in for AI Hub
    if (pathname === '/patients') {
      openAuthModal('login')
    } else {
      router.push('/patients?tab=CHAT_AI')
    }
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label="Open AI Assistant"
      title="Open iRehabCare AI Assistant"
      className="fixed bottom-6 right-6 z-40 inline-flex items-center gap-2 rounded-full bg-primary-blue px-4 py-3 text-sm font-semibold text-white shadow-lg ring-4 ring-blue-100 transition-all hover:bg-blue-700 hover:scale-105 active:scale-95"
    >
      <Sparkles className="h-5 w-5" aria-hidden="true" />
      <span>AI Assistant</span>
    </button>
  )
}
