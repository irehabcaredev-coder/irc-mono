'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { BadgeCheck, CheckCircle2, ChevronRight, Video } from 'lucide-react'
import { useDoctorDashboard } from '@/hooks/useDoctorDashboard'
import { timeAgo, when } from '@/components/doctor/AttentionList'
import AttentionAccordion from '@/components/doctor/AttentionAccordion'
import AttentionSummary from '@/components/doctor/AttentionSummary'
import ProgressPanel from '@/components/doctor/ProgressPanel'
import DoctorCalendar from '@/components/doctor/DoctorCalendar'
import ShareProfileCard from '@/components/doctor/ShareProfileCard'
import MessageThreadDialog from '@/components/MessageThreadDialog'
import ScheduleMeetingModal from '@/components/doctor/ScheduleMeetingModal'

const card = 'rounded-card border border-line bg-surface p-4 sm:p-5'
const secondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'

const clock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const dayLabel = (iso) => {
  const d = new Date(iso)
  const today = new Date()
  const tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1)
  if (d.toDateString() === today.toDateString()) return 'Today'
  if (d.toDateString() === tomorrow.toDateString()) return 'Tomorrow'
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

/** What the doctor still has to do to be found and trusted, from the real profile. Each item names what is missing. */
function profileChecklist(p) {
  if (!p) return { percent: 0, missing: [], verified: false }
  const verified = !!p.rciRegistrationId || !!p.rciCardVerifiedAt || p.rciVerified
  const usa = p.country === 'USA'
  const checks = [
    // India: the RCI registration. United States: the ASHA certification, as a number or a verified certificate.
    usa ? ['ASHA certification', !!p.certificationNumber || verified] : ['RCI verification', verified],
    ['What you treat', (p.concerns || []).length > 0],
    ['The ages you see', (p.ageGroups || []).length > 0],
    ['Address and clinic', !!p.address],
    ['Available days and timing', (p.availableDays || []).length > 0 && !!p.availableTiming],
    ['Languages you speak', (p.languages || []).length > 0],
    ['Qualification', !!p.latestQualification],
    ['Phone number confirmed', !!p.contactConsentAt],
  ]
  return {
    percent: Math.round((checks.filter(([, ok]) => ok).length / checks.length) * 100),
    missing: checks.filter(([, ok]) => !ok).map(([label]) => label),
    verified,
    usa,
  }
}

/**
 * The doctor's home. On a computer it shows everything at once. On a phone it is kept short: the next appointment,
 * one compact card for what needs attention, and links to the profile and the numbers (a separate Analytics screen).
 */
export default function DoctorDashboardHome() {
  const router = useRouter()
  const [range, setRange] = useState('month')
  const [thread, setThread] = useState(null) // { id, name, tab }
  const [schedule, setSchedule] = useState(null) // { id, name }
  const { doctorId, doctorAuth, profile, appointments, appointmentsLoading, dash, dashLoading } = useDoctorDashboard(range)

  const upcoming = useMemo(() => {
    const now = Date.now()
    return appointments
      .filter((a) => a.status !== 'CANCELLED' && new Date(a.scheduledEnd || a.scheduledAt).getTime() > now)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
  }, [appointments])
  const next = upcoming[0]
  const later = upcoming.slice(1, 3)

  const attention = dash?.attention
  const attentionCount = attention ? attention.requests.length + attention.changeRequests.length + (attention.pendingSummaries || []).length + attention.unreadNotes.length : 0
  const checklist = profileChecklist(profile)
  const firstName = (profile?.name || doctorAuth.name || '').replace(/^dr\.?\s+/i, '').trim().split(/\s+/)[0]
  const joinSoon = next && new Date(next.scheduledAt).getTime() - Date.now() <= 10 * 60_000
  const todayCount = upcoming.filter((a) => new Date(a.scheduledAt).toDateString() === new Date().toDateString()).length

  const openReply = (p) => setThread({ ...p, tab: 'notes' })
  const openSchedule = (p) => setSchedule(p)

  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
        <h1 className="text-[24px] font-bold leading-[1.2] text-ink sm:text-[28px] lg:text-[32px]">{firstName ? `Hello, Dr ${firstName}` : 'Hello'}</h1>
        <p className="text-[13px] text-muted lg:text-[14px]">{new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
      </div>

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="space-y-4 lg:space-y-6">
          {/* ---- Phone: next appointment first, then one compact attention card ---- */}
          <section aria-labelledby="coming-title" className={`${card} lg:hidden`}>
            <h2 id="coming-title" className="text-[16px] font-semibold text-ink">
              Next appointment
            </h2>
            {appointmentsLoading ? (
              <div className="mt-3 h-24 animate-pulse rounded-control bg-subtle" aria-busy="true" aria-label="Loading" />
            ) : !next ? (
              <p className="mt-2 text-[15px] leading-[1.5] text-body">Nothing booked. New requests show below.</p>
            ) : (
              <>
                <p className="mt-1 text-[22px] font-bold leading-[1.25] text-ink tabular">
                  {dayLabel(next.scheduledAt)}, {clock(next.scheduledAt)}
                </p>
                <p className="text-[15px] text-body">
                  {next.patient?.name || 'A patient'}
                  {next.meetingName ? ` · ${next.meetingName}` : ''}
                </p>
                <div className="mt-3 flex items-center gap-2">
                  <button type="button" onClick={() => router.push(`/meeting/${next.id}`)} className={`${joinSoon ? primary : secondary} flex-1`}>
                    <Video className="h-4 w-4" aria-hidden="true" />
                    Join call
                  </button>
                  {next.patient?.id && (
                    <button type="button" onClick={() => setThread({ id: next.patient.id, name: next.patient.name || 'Patient', tab: 'notes' })} className={secondary}>
                      Notes
                    </button>
                  )}
                </div>
                {!joinSoon && <p className="mt-2 text-[13px] text-muted">You can join 10 minutes before it starts.</p>}
                {later.length > 0 && (
                  <ul className="mt-3 divide-y divide-line border-t border-line">
                    {later.map((a) => (
                      <li key={a.id} className="flex items-center justify-between gap-2 py-2 text-[14px]">
                        <span className="min-w-0 truncate text-ink">{a.patient?.name || 'A patient'}</span>
                        <span className="shrink-0 text-body tabular">
                          {dayLabel(a.scheduledAt)}, {clock(a.scheduledAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                <Link href="/dashboard/appointments" className="mt-1 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-primary hover:text-primary-hover">
                  All appointments{upcoming.length > 1 ? ` (${upcoming.length})` : ''}
                </Link>
              </>
            )}
          </section>

          <div className="lg:hidden">
            <AttentionSummary attention={attention} onReply={openReply} onSchedule={openSchedule} />
          </div>

          <div className="space-y-2 lg:hidden">
            {checklist.missing.length > 0 && (
              <Link href="/dashboard/profile" className="flex min-h-[52px] items-center gap-3 rounded-card border border-line bg-surface px-4">
                <span className="min-w-0 flex-1 text-[14px] text-body">
                  <span className="font-semibold text-ink">Profile {checklist.percent}%</span> · to add: {checklist.missing[0]}
                  {checklist.missing.length > 1 ? ` + ${checklist.missing.length - 1} more` : ''}
                </span>
                <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
              </Link>
            )}
            <Link href="/dashboard/analytics" className="flex min-h-[52px] items-center gap-3 rounded-card border border-line bg-surface px-4">
              <span className="min-w-0 flex-1 text-[14px] text-body">
                <span className="font-semibold text-ink">Your numbers</span>
                {dash ? (
                  <>
                    {' '}
                    · this month <span className="tabular">{dash.progress.range === 'month' ? dash.progress.consultations : '–'}</span> consultations
                  </>
                ) : null}
              </span>
              <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
            </Link>
          </div>

          {/* ---- Computer: everything at once ---- */}
          <section aria-labelledby="attention-title" className={`${card} hidden lg:block`}>
            <h2 id="attention-title" className="flex items-center gap-2 text-[18px] font-semibold text-ink">
              Needs your attention
              {attentionCount > 0 && <span className="rounded-full bg-warning-light px-2 py-0.5 text-[13px] font-semibold text-warning-text tabular">{attentionCount}</span>}
            </h2>
            {!attention ? (
              <div className="mt-3 h-16 animate-pulse rounded-control bg-subtle" aria-busy="true" aria-label="Loading" />
            ) : attentionCount === 0 ? (
              <p className="mt-3 flex items-center gap-2 text-[15px] text-body">
                <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
                You are all caught up.
              </p>
            ) : (
              <AttentionAccordion attention={attention} onReply={openReply} onSchedule={openSchedule} />
            )}
          </section>

          <section aria-labelledby="next-title" className={`${card} hidden lg:block`}>
            <h2 id="next-title" className="text-[18px] font-semibold text-ink">
              Next appointment
            </h2>
            {appointmentsLoading ? (
              <div className="mt-3 h-24 animate-pulse rounded-control bg-subtle" aria-busy="true" aria-label="Loading" />
            ) : !next ? (
              <p className="mt-2 text-[15px] leading-[1.55] text-body">Nothing booked. When a patient asks for an appointment, it appears above and you can schedule a time.</p>
            ) : (
              <>
                <p className="mt-2 text-[24px] font-bold leading-[1.25] text-ink tabular">{when(next.scheduledAt)}</p>
                <p className="mt-1 text-[15px] text-body">
                  with {next.patient?.name || 'a patient'}
                  {next.meetingName ? ` · ${next.meetingName}` : ''}
                </p>
                {(next.patient?.issues || []).length > 0 && <p className="mt-1 text-[14px] text-muted">They said they need help with: {next.patient.issues.join(', ')}</p>}
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <button type="button" onClick={() => router.push(`/meeting/${next.id}`)} className={joinSoon ? primary : secondary}>
                    <Video className="h-4 w-4" aria-hidden="true" />
                    Join video call
                  </button>
                  {next.patient?.id && (
                    <>
                      <button type="button" onClick={() => setThread({ id: next.patient.id, name: next.patient.name || 'Patient', tab: 'notes' })} className={secondary}>
                        Notes
                      </button>
                      <button type="button" onClick={() => setThread({ id: next.patient.id, name: next.patient.name || 'Patient', tab: 'files' })} className={secondary}>
                        Reports
                      </button>
                    </>
                  )}
                  {!joinSoon && <span className="w-full text-[13px] text-muted">You can join 10 minutes before it starts.</span>}
                </div>
                {upcoming.length > 1 && (
                  <p className="mt-4 border-t border-line pt-3 text-[14px] text-body">
                    {todayCount > 1 ? `${todayCount - 1} more today · ` : ''}
                    {upcoming.length - 1} more coming up
                  </p>
                )}
              </>
            )}
          </section>

          <div className="hidden lg:block">
            <ProgressPanel range={range} onRangeChange={setRange} dash={dash} loading={dashLoading} />
            <Link href="/dashboard/analytics" className="mt-2 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-primary hover:text-primary-hover">
              More detail in Analytics
            </Link>
          </div>
        </div>

        {/* Right column: computer only. On a phone these live in Profile and Analytics. */}
        <div className="hidden space-y-6 lg:block">
          <DoctorCalendar appointments={appointments} onOpenNotes={(id, name) => setThread({ id, name, tab: 'notes' })} />

          <section aria-labelledby="profile-title" className={card}>
            <div className="flex items-center justify-between gap-2">
              <h2 id="profile-title" className="text-[16px] font-semibold text-ink">
                Your profile
              </h2>
              {checklist.verified ? (
                <span className="inline-flex items-center gap-1 rounded-sm bg-success-light px-2 py-0.5 text-[13px] font-semibold text-success-text">
                  <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  Verified
                </span>
              ) : checklist.usa ? null : (
                <span className="rounded-sm bg-warning-light px-2 py-0.5 text-[13px] font-semibold text-warning-text">Verification pending</span>
              )}
            </div>
            <div className="mt-3 flex items-center gap-3">
              <div className="h-2 flex-1 overflow-hidden rounded-full bg-subtle" role="progressbar" aria-valuenow={checklist.percent} aria-valuemin={0} aria-valuemax={100} aria-label="Profile completeness">
                <div className="h-full rounded-full bg-primary" style={{ width: `${checklist.percent}%` }} />
              </div>
              <span className="text-[14px] font-semibold text-ink tabular">{checklist.percent}%</span>
            </div>
            {!checklist.verified && !checklist.usa && (
              <p className="mt-2 text-[14px] leading-[1.5] text-body">
                To get verified, add your RCI registration number.{' '}
                <Link href="/dashboard/profile#verify" className="font-semibold text-primary hover:text-primary-hover">
                  Show me how
                </Link>
              </p>
            )}
            {checklist.missing.length > 0 ? <p className="mt-2 text-[14px] leading-[1.5] text-body">Still to add: {checklist.missing.join(', ')}.</p> : <p className="mt-2 text-[14px] text-body">Your profile is complete.</p>}
            <Link href="/dashboard/profile" className="mt-3 inline-flex min-h-[44px] items-center text-[14px] font-semibold text-primary hover:text-primary-hover">
              {checklist.missing.length > 0 ? 'Complete your profile' : 'View your profile'}
            </Link>
          </section>

          <ShareProfileCard doctorId={doctorId} doctorName={profile?.name} />

          <section aria-labelledby="views-title" className={card}>
            <h2 id="views-title" className="text-[16px] font-semibold text-ink">
              Who looked at your profile
            </h2>
            <p className="mt-1 text-[14px] text-body tabular">
              <span className="font-semibold text-ink">{dash?.views.last7Days ?? '–'}</span> {dash?.views.last7Days === 1 ? 'patient' : 'patients'} in the last 7 days
            </p>
            {dash?.views.recent.length > 0 && (
              <ul className="mt-2 divide-y divide-line">
                {dash.views.recent.map((v, i) => (
                  <li key={i} className="flex items-center justify-between gap-2 py-2 text-[14px]">
                    <span className="text-ink">{v.patientName || 'A patient'}</span>
                    <span className="text-muted tabular">{timeAgo(v.viewedAt)}</span>
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 text-[13px] leading-[1.5] text-muted">A name shows only if the patient chose to share it.</p>
          </section>
        </div>
      </div>

      {thread && <MessageThreadDialog otherId={thread.id} otherName={thread.name} initialTab={thread.tab} asPatient={false} onClose={() => setThread(null)} />}
      <ScheduleMeetingModal isOpen={!!schedule} onClose={() => setSchedule(null)} patientId={schedule?.id} patientName={schedule?.name} />
    </div>
  )
}
