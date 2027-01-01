'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter, usePathname } from 'next/navigation'
import { Bookmark, Calendar, ChevronUp, CircleUser, LayoutDashboard, Search, Sparkles } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { usePatientActivity } from '@/hooks/usePatientActivity'
import { useAiStatus } from '@/hooks/useAiStatus'
import { deletePatientAccount } from '@/lib/patientApi'
import { patientViewUrl } from '@/lib/patientViews'

// Signed-in patients only. A signed-out visitor sees no menu at all: the page is just the list of doctors.
// `when` decides whether a place is worth showing yet. A new patient (no appointment so far) sees the short menu:
// the dashboard is their doctor search, so "Find specialists" and "Saved specialists" appear once they have had an appointment.
const TABS = [
  { id: 'DASHBOARD', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { id: 'FIND_SPECIALIST', label: 'Find specialists', short: 'Specialists', icon: Search, when: (a) => a.stage === 'ACTIVE' },
  { id: 'APPOINTMENTS', label: 'My appointments', short: 'Visits', icon: Calendar },
  { id: 'SAVED_DOCTORS', label: 'Saved specialists', short: 'Saved', icon: Bookmark, when: (a) => a.stage === 'ACTIVE', phoneInAccount: true },
  { id: 'CHAT_AI', label: 'Ask AI', short: 'Ask AI', icon: Sparkles },
]

export default function Sidebar() {
  const activeTab = usePatientStore((state) => state.activeTab)
  const setActiveTab = usePatientStore((state) => state.setActiveTab)
  const logout = usePatientStore((state) => state.logout)
  const activity = usePatientActivity()
  const ai = useAiStatus()
  const [isCircleUserOpen, setIsCircleUserOpen] = useState(false)
  const settingsRef = useRef(null)
  const phoneAccountRef = useRef(null)
  const router = useRouter()
  const pathname = usePathname()

  // Close the account menu on an outside click
  useEffect(() => {
    if (!isCircleUserOpen) return
    const handleClickOutside = (event) => {
      const inside = [settingsRef.current, phoneAccountRef.current].some((el) => el && el.contains(event.target))
      if (!inside) setIsCircleUserOpen(false)
    }
    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('touchstart', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('touchstart', handleClickOutside)
    }
  }, [isCircleUserOpen])

  const isActive = (id) => {
    if (id === 'SAVED_DOCTORS') return pathname === '/patients/saved'
    return pathname === '/patients' && activeTab === id
  }

  const handleTabClick = (tabId) => {
    if (tabId === 'SAVED_DOCTORS') {
      router.push('/patients/saved')
      return
    }
    setActiveTab(tabId)
    // Coming from Saved doctors or Settings, the address says which section to open
    if (pathname !== '/patients') router.push(patientViewUrl(tabId))
  }

  const handleUpdateProfile = () => {
    setIsCircleUserOpen(false)
    router.push('/patients/settings')
  }

  const handleDeleteAccount = async () => {
    setIsCircleUserOpen(false)
    if (!confirm('Delete your account? Your personal details, chats and saved specialists are erased now and this cannot be undone. Your specialists keep their notes of past visits, without your name, phone or email. Payment records are kept without your personal details for 7 years, as the law requires.')) return
    try {
      await deletePatientAccount()
      logout()
    } catch (error) {
      alert(error.message || 'Could not delete your account. Please try again.')
    }
  }

  // The current place always shows, even before it has content, so the menu never loses track of where you are
  const visibleTabs = TABS.filter((tab) => tab.id !== 'CHAT_AI' || ai.chat).filter((tab) => !tab.when || isActive(tab.id) || (!activity.loading && tab.when(activity)))
  const phoneTabs = visibleTabs.filter((tab) => !tab.phoneInAccount)

  const navItem = (tab, onAfter) => {
    const active = isActive(tab.id)
    const Icon = tab.icon
    return (
      <li key={tab.id}>
        <button
          type="button"
          onClick={() => {
            handleTabClick(tab.id)
            onAfter?.()
          }}
          aria-current={active ? 'page' : undefined}
          className={`flex min-h-[44px] w-full items-center gap-3 rounded-control px-3 text-left text-[14px] font-semibold transition-colors ${
            active ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
          }`}
        >
          <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
          {tab.label}
        </button>
      </li>
    )
  }

  const accountMenu = (placement) => (
    <div ref={placement === 'desktop' ? settingsRef : undefined} className="relative">
      <button
        type="button"
        onClick={() => setIsCircleUserOpen((open) => !open)}
        aria-expanded={isCircleUserOpen}
        className="flex min-h-[44px] w-full items-center justify-between rounded-control px-3 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
      >
        <span className="flex items-center gap-3">
          <CircleUser className="h-5 w-5" aria-hidden="true" />
          Profile
        </span>
        <ChevronUp className={`h-4 w-4 text-muted transition-transform ${isCircleUserOpen ? '' : 'rotate-180'}`} aria-hidden="true" />
      </button>
      {isCircleUserOpen && (
        <div className="absolute bottom-full left-0 right-0 z-50 mb-2 overflow-hidden rounded-control border border-line bg-surface py-1 shadow-elev-2">
          <button type="button" onClick={handleUpdateProfile} className="flex min-h-[44px] w-full items-center px-3 text-left text-[14px] text-ink hover:bg-subtle">
            Update account info
          </button>
          <button type="button" onClick={handleDeleteAccount} className="flex min-h-[44px] w-full items-center px-3 text-left text-[14px] text-error hover:bg-error-light">
            Delete account
          </button>
        </div>
      )}
    </div>
  )

  return (
    <>
      {/* Desktop */}
      <aside className="fixed bottom-0 left-0 top-16 z-20 hidden w-64 flex-col border-r border-line bg-surface lg:flex" aria-label="Patient menu">
        <ul className="flex-1 space-y-1 overflow-y-auto p-4">{visibleTabs.map((tab) => navItem(tab))}</ul>
        <div className="border-t border-line p-4">{accountMenu('desktop')}</div>
      </aside>

      {/* Phone: a floating bar at the bottom of the screen, like the apps people already use */}
      <nav
        aria-label="Patient menu"
        className="fixed inset-x-3 z-30 lg:hidden"
        style={{ bottom: 'max(12px, env(safe-area-inset-bottom))' }}
      >
        <div ref={phoneAccountRef} className="relative">
          {isCircleUserOpen && (
            <div className="absolute bottom-full right-0 mb-2 w-64 overflow-hidden rounded-card border border-line bg-surface py-1 shadow-elev-2">
              {TABS.filter((tab) => tab.phoneInAccount).map((tab) => {
                const Icon = tab.icon
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setIsCircleUserOpen(false)
                      handleTabClick(tab.id)
                    }}
                    className="flex min-h-[44px] w-full items-center gap-3 px-3 text-left text-[14px] text-ink hover:bg-subtle"
                  >
                    <Icon className="h-5 w-5 text-muted" aria-hidden="true" />
                    {tab.label}
                  </button>
                )
              })}
              <button type="button" onClick={handleUpdateProfile} className="flex min-h-[44px] w-full items-center gap-3 px-3 text-left text-[14px] text-ink hover:bg-subtle">
                <CircleUser className="h-5 w-5 text-muted" aria-hidden="true" />
                Update account info
              </button>
              <button type="button" onClick={handleDeleteAccount} className="flex min-h-[44px] w-full items-center px-3 pl-11 text-left text-[14px] text-error hover:bg-error-light">
                Delete account
              </button>
            </div>
          )}

          <ul className="flex items-stretch justify-around gap-1 rounded-dialog border border-line bg-surface/80 p-1.5 shadow-elev-2 backdrop-blur-md">
            {phoneTabs.map((tab) => {
              const active = isActive(tab.id)
              const Icon = tab.icon
              return (
                <li key={tab.id} className="flex-1">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCircleUserOpen(false)
                      handleTabClick(tab.id)
                    }}
                    aria-current={active ? 'page' : undefined}
                    aria-label={tab.label}
                    className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-card text-[13px] font-semibold transition-colors ${
                      active ? 'bg-primary-light text-primary' : 'text-body'
                    }`}
                  >
                    <Icon className="h-6 w-6" aria-hidden="true" />
                    {tab.short}
                  </button>
                </li>
              )
            })}
            <li className="flex-1">
              <button
                type="button"
                onClick={() => setIsCircleUserOpen((open) => !open)}
                aria-expanded={isCircleUserOpen}
                aria-label="Profile"
                className={`flex min-h-[56px] w-full flex-col items-center justify-center gap-0.5 rounded-card text-[13px] font-semibold transition-colors ${
                  isCircleUserOpen || pathname === '/patients/settings' ? 'bg-primary-light text-primary' : 'text-body'
                }`}
              >
                <CircleUser className="h-6 w-6" aria-hidden="true" />
                Profile
              </button>
            </li>
          </ul>
        </div>
      </nav>
    </>
  )
}
