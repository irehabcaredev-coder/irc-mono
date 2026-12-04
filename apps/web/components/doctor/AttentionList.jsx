'use client'

import Link from 'next/link'
import { CalendarClock, ClipboardList, MessageSquare, UserPlus } from 'lucide-react'

export const timeAgo = (iso) => {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours} h ago`
  const days = Math.floor(hours / 24)
  return days === 1 ? 'yesterday' : `${days} days ago`
}

export const when = (iso) =>
  new Date(iso).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

const secondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'

/**
 * What is waiting for the doctor, as rows with their buttons. `groups` picks which kinds to show:
 * 'requests' (asked for an appointment), 'changes' (asked to cancel or reschedule), 'notes' (unread notes).
 * Used in full on the desktop dashboard and inside the panel that opens from the phone's summary card.
 */
export default function AttentionList({ attention, groups = ['requests', 'changes', 'summaries', 'notes'], onReply, onSchedule, onNavigate }) {
  if (!attention) return null
  return (
    <ul className="divide-y divide-line">
      {groups.includes('requests') &&
        attention.requests.map((r) => (
          <li key={r.leadId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <UserPlus className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-[calc(100%-2rem)] flex-1 sm:min-w-0">
              <p className="text-[15px] font-semibold text-ink">{r.patientName || 'A patient'} asked for an appointment</p>
              <p className="text-[13px] text-muted">{timeAgo(r.requestedAt)}</p>
              {r.note && <p className="mt-1 rounded-control bg-subtle px-3 py-2 text-[14px] text-body">&ldquo;{r.note}&rdquo;</p>}
            </div>
            <div className="flex w-full gap-2 pl-8 sm:w-auto sm:pl-0">
              <button type="button" onClick={() => onReply({ id: r.patientId, name: r.patientName || 'Patient' })} className={secondary}>
                Reply
              </button>
              <button type="button" onClick={() => onSchedule({ id: r.patientId, name: r.patientName || 'Patient' })} className={primary}>
                Schedule
              </button>
            </div>
          </li>
        ))}

      {groups.includes('changes') &&
        attention.changeRequests.map((c) => (
          <li key={c.appointmentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <CalendarClock className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="min-w-[calc(100%-2rem)] flex-1 sm:min-w-0">
              <p className="text-[15px] font-semibold text-ink">
                {c.patientName || 'A patient'} asked to {c.type === 'CANCEL' ? 'cancel' : 'reschedule'}
              </p>
              <p className="text-[13px] text-muted tabular">Appointment on {when(c.scheduledAt)}</p>
              {c.note && <p className="mt-1 rounded-control bg-subtle px-3 py-2 text-[14px] text-body">&ldquo;{c.note}&rdquo;</p>}
            </div>
            <Link href="/dashboard/appointments" onClick={onNavigate} className={`${secondary} ml-8 sm:ml-0`}>
              Open appointments
            </Link>
          </li>
        ))}

      {groups.includes('summaries') &&
        (attention.pendingSummaries || []).map((s) => (
          <li key={s.appointmentId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <ClipboardList className="h-5 w-5 shrink-0 text-warning" aria-hidden="true" />
            <div className="min-w-[calc(100%-2rem)] flex-1 sm:min-w-0">
              <p className="text-[15px] font-semibold text-ink">Call with {s.patientName || 'a patient'} has no summary</p>
              <p className="text-[13px] text-muted tabular">{when(s.scheduledAt)}</p>
            </div>
            <Link href={`/dashboard/appointments?summary=${s.appointmentId}`} onClick={onNavigate} className={`${primary} ml-8 sm:ml-0`}>
              Write summary
            </Link>
          </li>
        ))}

      {groups.includes('notes') &&
        attention.unreadNotes.map((n) => (
          <li key={n.patientId} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3">
            <MessageSquare className="h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
            <p className="min-w-[calc(100%-2rem)] flex-1 text-[15px] font-semibold text-ink sm:min-w-0">
              {n.patientName || 'A patient'} sent {n.count} new {n.count === 1 ? 'note' : 'notes'}
            </p>
            <button type="button" onClick={() => onReply({ id: n.patientId, name: n.patientName || 'Patient' })} className={`${secondary} ml-8 sm:ml-0`}>
              Read
            </button>
          </li>
        ))}
    </ul>
  )
}
