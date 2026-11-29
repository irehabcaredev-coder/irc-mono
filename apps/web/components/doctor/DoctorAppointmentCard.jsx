'use client'

import { Video } from 'lucide-react'
import SharedFiles from '@/components/doctor/SharedFiles'

const secondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'
const quiet = 'min-h-[44px] rounded-control px-3 text-[14px] font-semibold text-primary hover:text-primary-hover'

const clock = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
const initials = (name = '') =>
  name
    .replace(/^dr\.?\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join('') || 'P'

/**
 * One appointment on the doctor's list. What can be done depends on where it is in time:
 * still to come (join, notes, change the time, cancel), or finished (write up the call, attach a prescription PDF).
 * A patient's cancel or reschedule request shows on the card with the doctor's answers.
 */
export default function DoctorAppointmentCard({ appointment: a, onJoin, onNotes, onFiles, onSummary, onReschedule, onCancel, onKeep, keeping }) {
  const now = Date.now()
  const start = new Date(a.scheduledAt).getTime()
  const end = new Date(a.scheduledEnd || a.scheduledAt).getTime()
  const cancelled = a.status === 'CANCELLED'
  const live = !cancelled && start <= now && end > now
  const upcoming = !cancelled && start > now
  const ended = !cancelled && end <= now
  const canJoinNow = live || (upcoming && start - now <= 10 * 60_000)
  const name = a.patient?.name || 'Patient'
  const written = !!a.summaryUpdatedAt
  const pending = a.changeRequestType

  const badge = cancelled
    ? { text: 'Cancelled', cls: 'bg-subtle text-body' }
    : live
      ? { text: 'Live now', cls: 'bg-success-light text-success-text' }
      : upcoming
        ? { text: 'Upcoming', cls: 'bg-primary-light text-primary' }
        : written
          ? { text: 'Completed', cls: 'bg-success-light text-success-text' }
          : { text: 'Needs summary', cls: 'bg-warning-light text-warning-text' }

  return (
    <article className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[17px] font-semibold leading-[1.35] text-ink">{a.meetingName || 'Consultation'}</h3>
          <p className="text-[14px] text-body tabular">
            {clock(a.scheduledAt)} – {clock(a.scheduledEnd)}
          </p>
        </div>
        <span className={`shrink-0 rounded-sm px-2 py-0.5 text-[12px] font-semibold ${badge.cls}`}>{badge.text}</span>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-light font-heading text-[14px] font-semibold text-primary" aria-hidden="true">
          {initials(name)}
        </span>
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold text-ink">{name}</p>
          {(a.patient?.issues || []).length > 0 && <p className="truncate text-[13px] text-muted">{a.patient.issues.join(', ')}</p>}
        </div>
      </div>

      <SharedFiles files={a.files || []} compact />

      {pending && (upcoming || live) && (
        <div className="mt-4 rounded-control bg-warning-light p-3" role="status">
          <p className="text-[14px] font-semibold text-warning-text">{name} asked to {pending === 'CANCEL' ? 'cancel' : 'reschedule'} this appointment</p>
          {a.changeRequestNote && <p className="mt-1 text-[14px] text-body">&ldquo;{a.changeRequestNote}&rdquo;</p>}
          <div className="mt-2 flex flex-wrap gap-2">
            {pending === 'CANCEL' ? (
              <button type="button" onClick={() => onCancel(a)} className={primary}>
                Cancel appointment
              </button>
            ) : (
              <button type="button" onClick={() => onReschedule(a)} className={primary}>
                Change time
              </button>
            )}
            <button type="button" onClick={() => onKeep(a)} disabled={keeping === a.id} className={secondary}>
              {keeping === a.id ? 'Saving...' : 'Keep as is'}
            </button>
          </div>
        </div>
      )}

      {(upcoming || live) && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onJoin(a.id)} className={canJoinNow ? primary : secondary}>
            <Video className="h-4 w-4" aria-hidden="true" />
            {live ? 'Join now' : 'Join video call'}
          </button>
          <button type="button" onClick={() => onNotes(a)} className={secondary}>
            Notes
          </button>
          <button type="button" onClick={() => onFiles(a)} className={secondary}>
            Reports
          </button>
          {upcoming && !pending && (
            <>
              <button type="button" onClick={() => onReschedule(a)} className={quiet}>
                Change time
              </button>
              <button type="button" onClick={() => onCancel(a)} className="min-h-[44px] rounded-control px-3 text-[14px] font-semibold text-error hover:opacity-80">
                Cancel
              </button>
            </>
          )}
          {!canJoinNow && <span className="w-full text-[13px] text-muted">You can join 10 minutes before it starts.</span>}
        </div>
      )}

      {ended && (
        <div className="mt-4 border-t border-line pt-4">
          {written ? (
            <dl className="space-y-2 text-[14px]">
              {[
                ['Summary', a.summary],
                ['Prescription', a.prescription],
                ['Medicines', a.medicines],
              ]
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</dt>
                    <dd className="line-clamp-3 whitespace-pre-wrap text-body">{v}</dd>
                  </div>
                ))}
            </dl>
          ) : (
            <p className="text-[14px] text-body">No summary written yet. The patient sees what you add here.</p>
          )}
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => onSummary(a)} className={written ? secondary : primary}>
              {written ? 'Edit summary' : 'Add summary'}
            </button>
            <button type="button" onClick={() => onFiles(a)} className={secondary}>
              Prescription PDF
            </button>
            <button type="button" onClick={() => onNotes(a)} className={quiet}>
              Notes
            </button>
          </div>
        </div>
      )}
    </article>
  )
}
