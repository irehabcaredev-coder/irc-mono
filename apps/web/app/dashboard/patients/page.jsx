'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { CalendarClock, ChevronRight, ClipboardList, MessageSquare, Search, UserPlus } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchMyPatients } from '@/lib/doctorApi'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import { timeAgo } from '@/components/doctor/AttentionList'

const TABS = [
  { id: 'all', label: 'All', empty: 'No patients yet. When someone asks you for an appointment, they appear here.' },
  { id: 'requests', label: 'Requests', empty: 'No appointment requests waiting.' },
  { id: 'notes', label: 'Notes', empty: 'No patient has written to you yet.' },
  { id: 'upcoming', label: 'Upcoming', empty: 'No upcoming appointments.' },
  { id: 'writeup', label: 'To write up', empty: 'Every finished call has a summary.' },
]

const dateText = (iso) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
const dayTime = (iso) => new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
const initials = (name = '') =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'P'

const FILTERS = {
  all: () => true,
  requests: (p) => p.waiting,
  notes: (p) => p.hasNotes,
  upcoming: (p) => !!p.nextAppointment,
  writeup: (p) => p.needsSummary > 0,
}

/** What to show first within each tab. */
const SORTS = {
  all: (a, b) => new Date(b.lastActivity || 0) - new Date(a.lastActivity || 0),
  requests: (a, b) => new Date(b.requestedAt || 0) - new Date(a.requestedAt || 0),
  notes: (a, b) => b.unreadNotes - a.unreadNotes || new Date(b.lastMessageAt || 0) - new Date(a.lastMessageAt || 0),
  upcoming: (a, b) => new Date(a.nextAppointment || 0) - new Date(b.nextAppointment || 0),
  writeup: (a, b) => new Date(b.lastVisit || 0) - new Date(a.lastVisit || 0),
}

function PatientRow({ p }) {
  const bits = [p.age ? `${p.age}` : null, p.gender ? p.gender.charAt(0) + p.gender.slice(1).toLowerCase().replace(/_/g, ' ') : null, p.city].filter(Boolean).join(' · ')
  return (
    <li>
      <Link href={`/dashboard/patients/${p.patientId}`} className="flex items-center gap-3 px-3 py-3 hover:bg-subtle sm:px-5">
        <span className="hidden h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light font-heading text-[15px] font-semibold text-primary min-[400px]:flex" aria-hidden="true">
          {initials(p.name || '')}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-semibold text-ink">{p.name || 'Patient'}</span>
          <span className="block truncate text-[13px] text-muted">{[bits, (p.issues || []).join(', ')].filter(Boolean).join(' · ') || ' '}</span>
          <span className="mt-1.5 flex flex-wrap items-center gap-1.5">
            {p.waiting && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-primary-light px-2 py-0.5 text-[12px] font-semibold text-primary">
                <UserPlus className="h-3 w-3" aria-hidden="true" />
                Request · {timeAgo(p.requestedAt)}
              </span>
            )}
            {p.unreadNotes > 0 && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-warning-light px-2 py-0.5 text-[12px] font-semibold text-warning-text">
                <MessageSquare className="h-3 w-3" aria-hidden="true" />
                {p.unreadNotes} new {p.unreadNotes === 1 ? 'note' : 'notes'}
              </span>
            )}
            {p.nextAppointment && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-success-light px-2 py-0.5 text-[12px] font-semibold text-success-text tabular">
                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                {dayTime(p.nextAppointment)}
              </span>
            )}
            {p.needsSummary > 0 && (
              <span className="inline-flex items-center gap-1 rounded-sm bg-warning-light px-2 py-0.5 text-[12px] font-semibold text-warning-text">
                <ClipboardList className="h-3 w-3" aria-hidden="true" />
                {p.needsSummary} to write up
              </span>
            )}
            {!p.waiting && !p.nextAppointment && p.lastVisit && <span className="text-[12px] text-muted tabular">Last visit {dateText(p.lastVisit)}</span>}
          </span>
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
      </Link>
    </li>
  )
}

export default function PatientsPage() {
  const router = useRouter()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [isHydrated, setIsHydrated] = useState(false)
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated) return
    if (!doctorAuth.isAuthed) router.push('/auth')
    else if (!doctorAuth.isOnboarded) router.push('/onboarding')
  }, [doctorAuth, router, isHydrated])

  const { data: patients = [], isLoading } = useQuery({
    queryKey: ['doctorPatients', doctorAuth.doctorId],
    queryFn: fetchMyPatients,
    select: (r) => r?.data || [],
    enabled: !!doctorAuth.doctorId,
    refetchInterval: 60000,
  })

  const counts = useMemo(() => Object.fromEntries(Object.entries(FILTERS).map(([id, fn]) => [id, patients.filter(fn).length])), [patients])
  const unreadTotal = patients.reduce((n, p) => n + p.unreadNotes, 0)

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return patients
      .filter(FILTERS[tab])
      .filter((p) => !q || (p.name || '').toLowerCase().includes(q))
      .sort(SORTS[tab])
  }, [patients, tab, query])

  if (!isHydrated || !doctorAuth.isAuthed) return null
  const current = TABS.find((t) => t.id === tab)

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <div className="mx-auto max-w-[920px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
          <h1 className="text-[24px] font-bold leading-[1.2] text-ink sm:text-[28px] lg:text-[32px]">Patients</h1>
          <p className="mt-1 text-[15px] text-body">Everyone who has asked you for an appointment or has one with you.</p>

          <div role="tablist" aria-label="Patient groups" className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 rounded-control border px-4 text-[14px] font-semibold transition-colors ${
                  tab === t.id ? 'border-primary bg-primary-light text-primary' : 'border-line-strong bg-surface text-ink hover:bg-subtle'
                }`}
              >
                {t.label}
                <span className={`rounded-full px-2 text-[12px] tabular ${tab === t.id ? 'bg-primary text-white' : 'bg-subtle text-body'}`}>{counts[t.id] ?? 0}</span>
                {t.id === 'notes' && unreadTotal > 0 && <span className="h-2 w-2 rounded-full bg-warning" aria-label={`${unreadTotal} unread`} />}
              </button>
            ))}
          </div>

          <div className="relative mt-4">
            <label htmlFor="patient-search" className="sr-only">
              Search patients by name
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="patient-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name"
              className="min-h-[48px] w-full rounded-control border border-line-input bg-surface pl-10 pr-3 text-[16px] text-ink hover:border-muted"
            />
          </div>

          <div className="mt-4 overflow-hidden rounded-card border border-line bg-surface" role="tabpanel">
            {isLoading ? (
              <div className="space-y-px" aria-busy="true" aria-label="Loading">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-[84px] animate-pulse bg-subtle" />
                ))}
              </div>
            ) : shown.length === 0 ? (
              <p className="p-6 text-center text-[15px] text-body">{query.trim() ? 'No patient matches that name.' : current.empty}</p>
            ) : (
              <ul className="divide-y divide-line">
                {shown.map((p) => (
                  <PatientRow key={p.patientId} p={p} />
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
