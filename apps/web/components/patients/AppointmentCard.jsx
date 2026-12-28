'use client'

import { useState } from 'react'
import { CalendarDays, ChevronDown, Clock, Video } from 'lucide-react'
import { withTitle } from '@/lib/doctorDisplay'
import { browserZone } from '@/lib/viewerPrefs'
import { zoneShortName } from '@/lib/timeConvert.mjs'


const secondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'

/**
 * One appointment in the patient's list. What can be done depends on where it is in time:
 * still to come (join, write to the doctor, upload reports, ask to change it), or finished.
 */
export default function AppointmentCard({ appointment, onJoin, onNote, onChange }) {
  const now = Date.now()
  const start = new Date(appointment.scheduledAt).getTime()
  const end = new Date(appointment.scheduledEnd || appointment.scheduledAt).getTime()
  const cancelled = appointment.status === 'CANCELLED'
  const live = !cancelled && start <= now && end > now
  const upcoming = !cancelled && start > now
  const open = live || upcoming // still to come, or happening now
  const canJoinNow = live || (upcoming && start - now <= 10 * 60_000) // the call opens 10 minutes before the start
  const doctorName = withTitle(appointment.doctor?.name || 'your specialist')
  const pending = appointment.changeRequestType
  const [showDetails, setShowDetails] = useState(false)

  const date = new Date(appointment.scheduledAt).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })
  const time = new Date(appointment.scheduledAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

  const timeOpts = { hour: 'numeric', minute: '2-digit' }
  const endTime = appointment.scheduledEnd ? new Date(appointment.scheduledEnd).toLocaleTimeString('en-IN', timeOpts) : ''
  const fullDate = new Date(appointment.scheduledAt).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const minutes = appointment.scheduledEnd ? Math.round((end - start) / 60000) : 0
  const zoneName = zoneShortName(browserZone(), new Date(appointment.scheduledAt))

  const badge = cancelled
    ? { text: 'Cancelled', cls: 'bg-subtle text-body' }
    : live
      ? { text: 'Live now', cls: 'bg-success-light text-success-text' }
      : upcoming
        ? { text: 'Upcoming', cls: 'bg-primary-light text-primary' }
        : { text: 'Completed', cls: 'bg-subtle text-body' }

  return (
    <article className={`rounded-card border border-line bg-surface p-5 ${open ? '' : 'cursor-pointer'}`} onClick={open ? undefined : () => setShowDetails((v) => !v)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-[18px] font-semibold leading-[1.35] text-ink">{doctorName}</h3>
          <p className="text-[14px] text-body">{appointment.meetingName || 'Consultation'}</p>
        </div>
        <span className={`shrink-0 rounded-sm px-2 py-0.5 text-[13px] font-semibold ${badge.cls}`}>{badge.text}</span>
      </div>

      <ul className="mt-3 space-y-1.5 text-[14px] text-body tabular">
        <li className="flex items-center gap-2.5">
          <CalendarDays className="h-4 w-4 text-muted" aria-hidden="true" />
          {date}
        </li>
        <li className="flex items-center gap-2.5">
          <Clock className="h-4 w-4 text-muted" aria-hidden="true" />
          {time}
        </li>
      </ul>

      {!open && (
        <>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation()
              setShowDetails((v) => !v)
            }}
            aria-expanded={showDetails}
            aria-controls={`visit-${appointment.id}`}
            className="mt-3 inline-flex min-h-[44px] items-center gap-1.5 rounded-control text-[14px] font-semibold text-primary hover:text-primary-hover"
          >
            {showDetails ? 'Hide details' : 'View details'}
            <ChevronDown className={`h-4 w-4 transition-transform ${showDetails ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {showDetails && (
            <dl id={`visit-${appointment.id}`} onClick={(e) => e.stopPropagation()} className="mt-1 grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 rounded-control bg-subtle p-4 text-[14px] leading-[1.5]">
              <dt className="font-semibold text-muted">Specialist</dt>
              <dd className="text-body">{doctorName}</dd>
              <dt className="font-semibold text-muted">Type</dt>
              <dd className="text-body">{appointment.meetingName || 'Consultation'}</dd>
              <dt className="font-semibold text-muted">Date</dt>
              <dd className="text-body">{fullDate}</dd>
              <dt className="font-semibold text-muted">Time</dt>
              <dd className="text-body tabular">
                {time}
                {endTime ? ` to ${endTime}` : ''}
                {zoneName ? ` (${zoneName})` : ''}
              </dd>
              {minutes > 0 && (
                <>
                  <dt className="font-semibold text-muted">Length</dt>
                  <dd className="text-body">{minutes} minutes</dd>
                </>
              )}
              <dt className="font-semibold text-muted">Status</dt>
              <dd className="text-body">{badge.text}</dd>
              {!cancelled && !(appointment.summary || appointment.prescription || appointment.medicines) && (
                <>
                  <dt className="font-semibold text-muted">Notes</dt>
                  <dd className="text-body">{doctorName} has not added a summary yet.</dd>
                </>
              )}
            </dl>
          )}
        </>
      )}

      {!cancelled && !open && (appointment.summary || appointment.prescription || appointment.medicines) && (
        <div className="mt-4 rounded-control bg-subtle p-4" onClick={(e) => e.stopPropagation()}>
          <p className="text-[13px] font-semibold text-ink">From {doctorName}</p>
          <dl className="mt-2 space-y-3 text-[14px] leading-[1.55]">
            {[
              ['Call summary', appointment.summary],
              ['Prescription', appointment.prescription],
              ['Medicines suggested', appointment.medicines],
            ]
              .filter(([, v]) => v)
              .map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] font-semibold uppercase tracking-wide text-muted">{k}</dt>
                  <dd className="whitespace-pre-wrap text-body">{v}</dd>
                </div>
              ))}
          </dl>
          <p className="mt-3 text-[13px] leading-[1.5] text-muted">Follow your specialist&apos;s advice. For anything urgent or unclear, send them a note or call your local emergency number.</p>
        </div>
      )}

      {pending && open && (
        <p className="mt-4 rounded-control bg-warning-light px-3 py-2 text-[14px] text-warning-text" role="status">
          {pending === 'CANCEL' ? 'You asked to cancel this appointment.' : 'You asked to reschedule this appointment.'} Waiting for {doctorName} to confirm.
        </p>
      )}

      {open && (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => onJoin(appointment.id)} className={canJoinNow ? primary : secondary}>
            <Video className="h-4 w-4" aria-hidden="true" />
            {live ? 'Join now' : 'Join video call'}
          </button>
          <button type="button" onClick={() => onNote(appointment, 'notes')} className={secondary}>
            Send a note
          </button>
          <button type="button" onClick={() => onNote(appointment, 'files')} className={secondary}>
            Upload reports
          </button>
          {upcoming && !pending && (
            <button type="button" onClick={() => onChange(appointment)} className="min-h-[44px] rounded-control px-3 text-[14px] font-semibold text-primary hover:text-primary-hover">
              Request a change
            </button>
          )}
          {!canJoinNow && <span className="w-full text-[13px] text-muted">You can join 10 minutes before it starts.</span>}
        </div>
      )}
    </article>
  )
}
