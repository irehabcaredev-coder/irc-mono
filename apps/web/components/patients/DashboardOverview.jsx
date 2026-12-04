'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { useRouter } from 'next/navigation'
import { Bookmark, Calendar, MessageCircle, Phone, Search, Video } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { usePatientActivity } from '@/hooks/usePatientActivity'
import MessageThreadDialog from '@/components/MessageThreadDialog'
import ChangeRequestDialog from '@/components/patients/ChangeRequestDialog'
import { fetchUnread } from '@/lib/messageApi'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { initials, locationLine, specialtyLabel } from '@/lib/doctorDisplay'
import { whatsappUrl } from '@/lib/phone'
import DoctorCard from '@/components/patients/DoctorCard'
import SelectMenu from '@/components/ui/SelectMenu'
import CityPicker from '@/components/CityPicker'

const CONCERN_OPTIONS = [
  { value: '', label: 'Any concern' },
  { value: 'AUDIOLOGIST', label: 'Hearing loss or hearing test' },
  { value: 'SPEECH_THERAPIST', label: 'Speech and communication' },
  { value: 'CHILD_SPEECH', label: "Child's speech development" },
  { value: 'ADULT_SPEECH', label: 'Adult speech difficulty' },
]

// What the patient picked as "What issues are you facing?" when they signed up
const CONCERN_FROM_SIGNUP = {
  hearing: 'AUDIOLOGIST',
  'speech & communication': 'SPEECH_THERAPIST',
  'child-related': 'CHILD_SPEECH',
  'adult / age-related': 'ADULT_SPEECH',
}

const withTitle = (name = '') => (/^(dr|prof)\.?\s/i.test(name.trim()) ? name.trim() : `Dr. ${name.trim()}`)

const timeAgo = (iso) => {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  if (days <= 0) return 'today'
  if (days === 1) return 'yesterday'
  if (days < 14) return `${days} days ago`
  return `${Math.floor(days / 7)} weeks ago`
}

const dayAndTime = (iso) => {
  const d = new Date(iso)
  return {
    day: d.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' }),
    time: d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }),
  }
}

const untilText = (startIso, endIso) => {
  const now = Date.now()
  const start = new Date(startIso).getTime()
  const end = new Date(endIso || startIso).getTime()
  if (now >= start && now < end) return 'In progress now'
  const minutes = Math.round((start - now) / 60000)
  if (minutes < 60) return `Starts in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}`
  const hours = Math.round(minutes / 60)
  if (hours < 24) return `Starts in ${hours} ${hours === 1 ? 'hour' : 'hours'}`
  const days = Math.round(hours / 24)
  return `In ${days} ${days === 1 ? 'day' : 'days'}`
}

const secondaryButton =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primaryButton =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'
const iconButton = 'flex h-11 w-11 shrink-0 items-center justify-center rounded-control border border-line-strong bg-surface transition-colors'

/**
 * The patient's home. It shows only what applies to them, in the order they are most likely to want it:
 * the next appointment, doctors they are waiting to hear from, doctors they saved, then past visits.
 * A patient with none of those sees one thing: a search for a doctor, pre-filled from their sign-up details.
 */
export default function DashboardOverview() {
  const router = useRouter()
  const patientProfile = usePatientStore((state) => state.patientProfile)
  const patientId = patientProfile?.patientId
  const setActiveTab = usePatientStore((state) => state.setActiveTab)
  const openProfileDrawer = usePatientStore((state) => state.openProfileDrawer)
  const openRequestDialog = usePatientStore((state) => state.openRequestDialog)
  const setSelectedConcern = usePatientStore((state) => state.setSelectedConcern)
  const setSelectedCity = usePatientStore((state) => state.setSelectedCity)

  const { loading, profile, stage, appointments, requests, saved: savedRaw } = usePatientActivity()
  // The doctor whose notes are open, and which doctors have replied since the patient last looked
  const [thread, setThread] = useState(null)
  const [changeFor, setChangeFor] = useState(null)
  const { data: unread = [] } = useQuery({
    queryKey: ['unreadNotes', 'patient'],
    queryFn: () => fetchUnread({ asPatient: true }),
    select: (r) => r?.data || [],
    refetchInterval: 60000,
  })
  const hasReply = (doctorId) => unread.some((u) => u.otherId === doctorId)
  const firstName = (profile?.name || patientProfile?.name || '').trim().split(/\s+/)[0]

  const { upcoming, past } = useMemo(() => {
    const now = Date.now()
    const live = appointments.filter((a) => a.status !== 'CANCELLED')
    const end = (a) => new Date(a.scheduledEnd || a.scheduledAt).getTime()
    return {
      upcoming: live.filter((a) => end(a) > now).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
      past: live.filter((a) => end(a) <= now).sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt)),
    }
  }, [appointments])

  // A request is answered once that doctor has scheduled an appointment after it
  const waiting = useMemo(
    () => requests.filter((r) => !appointments.some((a) => a.doctorId === r.doctor?.id && new Date(a.createdAt) >= new Date(r.requestedAt))),
    [requests, appointments],
  )
  const saved = useMemo(() => savedRaw.map(transformApiDoctorToCard).filter(Boolean), [savedRaw])

  // NEW patients have never had an appointment: the page is the search. ACTIVE patients get the full dashboard.
  const isNew = stage !== 'ACTIVE'
  const hasActivity = !isNew && upcoming.length + waiting.length + saved.length + past.length > 0

  const waitingSection =
    waiting.length > 0 ? (
            <section aria-labelledby="waiting-title">
              <h2 id="waiting-title" className="text-[20px] font-semibold text-ink">
                Waiting for a reply
              </h2>
              <ul className="mt-3 divide-y divide-line rounded-card border border-line bg-surface">
                {waiting.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5">
                    <Avatar name={r.doctor.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold text-ink">{withTitle(r.doctor.name || '')}</p>
                      <p className="text-[14px] text-body">Asked {timeAgo(r.requestedAt)}</p>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <a href={`tel:${r.doctor.contactNumber}`} className={`${iconButton} text-primary hover:border-primary hover:bg-primary-light`} aria-label={`Call ${r.doctor.name}`} title="Call">
                        <Phone className="h-5 w-5" aria-hidden="true" />
                      </a>
                      <a
                        href={whatsappUrl(r.doctor.whatsappNumber || r.doctor.contactNumber)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`${iconButton} text-success hover:border-success hover:bg-success-light`}
                        aria-label={`Message ${r.doctor.name} on WhatsApp`}
                        title="WhatsApp"
                      >
                        <MessageCircle className="h-5 w-5" aria-hidden="true" />
                      </a>
                      <button type="button" onClick={() => setThread({ id: r.doctor.id, name: withTitle(r.doctor.name || '') })} className={secondaryButton}>
                        {hasReply(r.doctor.id) ? 'New reply' : 'Send a note'}
                      </button>
                      <button type="button" onClick={() => openProfileDrawer(r.doctor.id)} className={secondaryButton}>
                        View profile
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          
    ) : null

  const findDoctors = (concern = '', city = '') => {
    setSelectedConcern(concern)
    setSelectedCity(city)
    setActiveTab('FIND_SPECIALIST')
  }

  return (
    <div className="mx-auto max-w-[920px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">{firstName ? `Hello, ${firstName}` : 'Hello'}</h1>
        {!loading && hasActivity && (
          <button type="button" onClick={() => findDoctors()} className={primaryButton}>
            <Search className="h-4 w-4" aria-hidden="true" />
            Find a doctor
          </button>
        )}
      </div>

      {loading ? (
        <div className="mt-8 space-y-4" aria-busy="true" aria-label="Loading">
          <div className="h-[170px] animate-pulse rounded-card border border-line bg-subtle" />
          <div className="h-[120px] animate-pulse rounded-card border border-line bg-subtle" />
        </div>
      ) : isNew || !hasActivity ? (
        <>
          {waitingSection && <div className="mt-8">{waitingSection}</div>}
          <FindFirstDoctor profile={profile} onSearch={findDoctors} />
        </>
      ) : (
        <div className="mt-8 space-y-10">
          {upcoming.length > 0 && <NextAppointment appointment={upcoming[0]} others={upcoming.slice(1)} onJoin={(id) => router.push(`/meeting/${id}`)} onNote={(doctorId, name, tab) => setThread({ id: doctorId, name, tab })} hasReply={hasReply} onChange={setChangeFor} />}

          {waitingSection}

          {saved.length > 0 && (
            <section aria-labelledby="saved-title">
              <div className="flex items-center justify-between gap-4">
                <h2 id="saved-title" className="text-[20px] font-semibold text-ink">
                  Saved doctors
                </h2>
                <Link href="/patients/saved" className="inline-flex min-h-[44px] items-center rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover">
                  See all
                </Link>
              </div>
              <ul className="mt-1 divide-y divide-line rounded-card border border-line bg-surface">
                {saved.slice(0, 3).map((d) => (
                  <li key={d.id} className="flex flex-wrap items-center gap-x-4 gap-y-3 p-4 sm:px-5">
                    <Avatar name={d.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[16px] font-semibold text-ink">{d.name}</p>
                      <p className="truncate text-[14px] text-body">{[specialtyLabel(d.specialty), locationLine(d)].filter(Boolean).join(' · ')}</p>
                    </div>
                    <div className="flex w-full items-center gap-2 sm:w-auto">
                      <button type="button" onClick={() => openProfileDrawer(d.id)} className={secondaryButton}>
                        View profile
                      </button>
                      <button type="button" onClick={() => openRequestDialog(d.id)} className="inline-flex min-h-[44px] items-center justify-center rounded-control border border-primary bg-surface px-4 text-[14px] font-semibold text-primary transition-colors hover:bg-primary-light">
                        Request appointment
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {past.length > 0 && (
            <section aria-labelledby="past-title">
              <div className="flex items-center justify-between gap-4">
                <h2 id="past-title" className="text-[20px] font-semibold text-ink">
                  Past appointments
                </h2>
                <button type="button" onClick={() => setActiveTab('APPOINTMENTS')} className="min-h-[44px] rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover">
                  See all
                </button>
              </div>
              <ul className="mt-1 divide-y divide-line rounded-card border border-line bg-surface">
                {past.slice(0, 3).map((a) => {
                  const { day, time } = dayAndTime(a.scheduledAt)
                  return (
                    <li key={a.id} className="flex flex-wrap items-center justify-between gap-2 p-4 sm:px-5">
                      <div>
                        <p className="text-[15px] font-semibold text-ink">{withTitle(a.doctor?.name || 'your doctor')}</p>
                        <p className="text-[14px] text-body tabular">
                          {day}, {time}
                        </p>
                      </div>
                      <span className="rounded-sm bg-subtle px-2 py-0.5 text-[12px] font-semibold text-body">Completed</span>
                    </li>
                  )
                })}
              </ul>
            </section>
          )}
        </div>
      )}
      {changeFor && <ChangeRequestDialog appointment={changeFor} doctorName={withTitle(changeFor.doctor?.name || 'your doctor')} onClose={() => setChangeFor(null)} />}
      {thread && <MessageThreadDialog otherId={thread.id} otherName={thread.name} initialTab={thread.tab} asPatient onClose={() => setThread(null)} />}
    </div>
  )
}

function Avatar({ name }) {
  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary-light font-heading text-[15px] font-semibold text-primary" aria-hidden="true">
      {initials(name)}
    </span>
  )
}

/** The next appointment, with the one thing to do about it. */
function NextAppointment({ appointment, others, onJoin, onNote, hasReply, onChange }) {
  const { day, time } = dayAndTime(appointment.scheduledAt)
  const minutesToStart = (new Date(appointment.scheduledAt).getTime() - Date.now()) / 60000
  const canJoinNow = minutesToStart <= 10 // the meeting page opens 10 minutes before the start

  return (
    <section aria-labelledby="next-title" className="rounded-card border border-line bg-surface p-5 sm:p-6">
      <p className="text-[13px] font-medium text-muted">Your next appointment</p>
      <h2 id="next-title" className="mt-1 text-[24px] font-bold leading-[1.25] text-ink tabular">
        {day}, {time}
      </h2>
      <p className="mt-1 text-[15px] text-body">
        with {withTitle(appointment.doctor?.name || 'your doctor')}
        {appointment.meetingName ? ` · ${appointment.meetingName}` : ''}
      </p>
      <p className="mt-3 text-[14px] font-semibold text-success-text">{untilText(appointment.scheduledAt, appointment.scheduledEnd)}</p>
      {appointment.changeRequestType && (
        <p className="mt-3 rounded-control bg-warning-light px-3 py-2 text-[14px] text-warning-text" role="status">
          {appointment.changeRequestType === 'CANCEL' ? 'You asked to cancel this appointment.' : 'You asked to reschedule this appointment.'} Waiting for the doctor to confirm.
        </p>
      )}

      <div className="mt-5 flex flex-wrap items-center gap-3">
        <button type="button" onClick={() => onJoin(appointment.id)} className={canJoinNow ? primaryButton : secondaryButton}>
          <Video className="h-4 w-4" aria-hidden="true" />
          Join video call
        </button>
        <button type="button" onClick={() => onNote(appointment.doctorId, withTitle(appointment.doctor?.name || 'your doctor'))} className={secondaryButton}>
          {hasReply(appointment.doctorId) ? 'New reply' : 'Send a note'}
        </button>
        <button type="button" onClick={() => onNote(appointment.doctorId, withTitle(appointment.doctor?.name || 'your doctor'), 'files')} className={secondaryButton}>
          Upload reports
        </button>
        {!appointment.changeRequestType && new Date(appointment.scheduledAt).getTime() > Date.now() && (
          <button type="button" onClick={() => onChange(appointment)} className="min-h-[44px] rounded-control px-3 text-[14px] font-semibold text-primary hover:text-primary-hover">
            Request a change
          </button>
        )}
        {!canJoinNow && <span className="w-full text-[13px] text-muted">You can join 10 minutes before it starts.</span>}
      </div>

      {others.length > 0 && (
        <p className="mt-5 border-t border-line pt-4 text-[14px] text-body">
          Also coming up:{' '}
          {others.slice(0, 2).map((a, i) => {
            const t = dayAndTime(a.scheduledAt)
            return (
              <span key={a.id} className="tabular">
                {i > 0 ? '; ' : ''}
                {t.day}, {t.time}
              </span>
            )
          })}
          {others.length > 2 ? ` and ${others.length - 2} more` : ''}
        </p>
      )}
    </section>
  )
}

/** A patient with no doctors yet: the whole page is the search, already filled in from what they told us at sign-up. */
function FindFirstDoctor({ profile, onSearch }) {
  const signupIssue = (profile?.issues?.[0] || '').toLowerCase()
  const startConcern = CONCERN_FROM_SIGNUP[signupIssue] || ''
  const startCity = profile?.city || ''

  // The form reads its starting values from the profile once it has loaded
  return <SearchPanel key={`${startConcern}|${startCity}`} startConcern={startConcern} startCity={startCity} onSearch={onSearch} />
}

function SearchPanel({ startConcern, startCity, onSearch }) {
  const [concern, setConcern] = useStateValue(startConcern)
  const [city, setCity] = useStateValue(startCity)

  const { data: suggestions = [], isLoading } = useQuery({
    queryKey: ['dashboardSuggestions', startConcern, startCity],
    queryFn: async () => {
      const ask = (searchCity) =>
        fetchAllDoctors({ page: 1, limit: 3, specialty: startConcern || undefined, search: searchCity || undefined, usePatientToken: true })
      let response = await ask(startCity)
      // Nobody in their city: show doctors from anywhere instead of nothing
      if (startCity && !(response?.data || []).length) response = await ask('')
      return (response?.data || []).map(transformApiDoctorToCard).filter(Boolean)
    },
  })

  return (
    <div className="mt-8">
      <section aria-labelledby="find-title" className="rounded-card border border-line bg-surface p-5 sm:p-6">
        <h2 id="find-title" className="text-[22px] font-bold leading-[1.25] text-ink">
          Find a doctor
        </h2>
        <p className="mt-1 text-[15px] text-body">Choose what you need help with and where you are.</p>

        <form
          onSubmit={(e) => {
            e.preventDefault()
            onSearch(concern, city)
          }}
          className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end"
        >
          <div>
            <label htmlFor="dash-concern" className="mb-1.5 block text-[13px] font-medium text-ink">
              Concern
            </label>
            <SelectMenu id="dash-concern" value={concern} onChange={setConcern} options={CONCERN_OPTIONS} />
          </div>
          <div>
            <label htmlFor="dash-city" className="mb-1.5 block text-[13px] font-medium text-ink">
              City
            </label>
            <CityPicker
              id="dash-city"
              value={city}
              allowAdd={false}
              onSelect={({ name }) => setCity(name)}
              onClear={() => setCity('')}
              placeholder="Any city"
              className="w-full min-h-[48px] rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted focus-visible:border-primary"
            />
          </div>
          <button type="submit" className="min-h-[48px] rounded-control bg-primary px-8 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
            Search
          </button>
        </form>
      </section>

      {(isLoading || suggestions.length > 0) && (
        <section aria-labelledby="suggested-title" className="mt-10">
          <h2 id="suggested-title" className="text-[20px] font-semibold text-ink">
            Doctors you may want to see
          </h2>
          <div className="mt-4 space-y-4">
            {isLoading
              ? [1, 2].map((i) => <div key={i} className="h-[200px] animate-pulse rounded-card border border-line bg-subtle" />)
              : suggestions.map((d) => <DoctorCard key={d.id} doctor={d} />)}
          </div>
        </section>
      )}
    </div>
  )
}

// Tiny helper: state seeded from a prop
function useStateValue(initial) {
  const [value, setValue] = useState(initial)
  return [value, setValue]
}
