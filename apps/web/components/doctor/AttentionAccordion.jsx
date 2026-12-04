'use client'

import { useState } from 'react'
import { CalendarClock, ChevronDown, ClipboardList, MessageSquare, UserPlus } from 'lucide-react'
import AttentionList from '@/components/doctor/AttentionList'

/**
 * The computer's "Needs your attention": one row per kind of thing waiting, each opening in place to show the details
 * and buttons. Closed by default, so the next appointment below it stays in view.
 */
export default function AttentionAccordion({ attention, onReply, onSchedule }) {
  const [open, setOpen] = useState(null) // which kind is open; one at a time

  const rows = [
    { id: 'requests', count: attention.requests.length, icon: UserPlus, color: 'text-primary', one: 'appointment request', many: 'appointment requests' },
    { id: 'changes', count: attention.changeRequests.length, icon: CalendarClock, color: 'text-warning', one: 'cancel or reschedule request', many: 'cancel or reschedule requests' },
    { id: 'summaries', count: (attention.pendingSummaries || []).length, icon: ClipboardList, color: 'text-warning', one: 'call waiting for a summary', many: 'calls waiting for a summary' },
    { id: 'notes', count: attention.unreadNotes.length, icon: MessageSquare, color: 'text-primary', one: 'patient with new notes', many: 'patients with new notes' },
  ].filter((r) => r.count > 0)

  return (
    <ul className="mt-1 divide-y divide-line">
      {rows.map((r) => {
        const Icon = r.icon
        const isOpen = open === r.id
        return (
          <li key={r.id}>
            <button
              type="button"
              onClick={() => setOpen(isOpen ? null : r.id)}
              aria-expanded={isOpen}
              aria-controls={`attention-panel-${r.id}`}
              className="flex min-h-[52px] w-full items-center gap-3 text-left"
            >
              <Icon className={`h-5 w-5 shrink-0 ${r.color}`} aria-hidden="true" />
              <span className="flex-1 text-[15px] text-ink">
                <span className="font-semibold tabular">{r.count}</span> {r.count === 1 ? r.one : r.many}
              </span>
              <ChevronDown className={`h-5 w-5 shrink-0 text-muted transition-transform ${isOpen ? 'rotate-180' : ''}`} aria-hidden="true" />
            </button>
            {isOpen && (
              <div id={`attention-panel-${r.id}`} className="border-t border-line pb-1">
                <AttentionList attention={attention} groups={[r.id]} onReply={onReply} onSchedule={onSchedule} />
              </div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
