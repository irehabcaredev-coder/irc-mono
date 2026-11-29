'use client'

import { useState } from 'react'
import { CalendarClock, CheckCircle2, ClipboardList, ChevronRight, MessageSquare, UserPlus, X } from 'lucide-react'
import AttentionList from '@/components/doctor/AttentionList'

/**
 * The phone's version of "Needs your attention": one card with a single row per kind of thing waiting (requests,
 * change requests, notes). A row opens a panel with the details and buttons, so the screen stays short.
 */
export default function AttentionSummary({ attention, onReply, onSchedule }) {
  const [open, setOpen] = useState(null) // 'requests' | 'changes' | 'notes' | null

  if (!attention) return <div className="h-32 animate-pulse rounded-card border border-line bg-subtle" aria-busy="true" aria-label="Loading" />

  const rows = [
    { id: 'requests', count: attention.requests.length, icon: UserPlus, color: 'text-primary', one: 'appointment request', many: 'appointment requests', title: 'Appointment requests' },
    { id: 'changes', count: attention.changeRequests.length, icon: CalendarClock, color: 'text-warning', one: 'change request', many: 'change requests', title: 'Change requests' },
    { id: 'summaries', count: (attention.pendingSummaries || []).length, icon: ClipboardList, color: 'text-warning', one: 'call waiting for a summary', many: 'calls waiting for a summary', title: 'Calls to write up' },
    { id: 'notes', count: attention.unreadNotes.length, icon: MessageSquare, color: 'text-primary', one: 'patient with new notes', many: 'patients with new notes', title: 'New notes' },
  ].filter((r) => r.count > 0)
  const total = rows.reduce((n, r) => n + r.count, 0)
  const current = rows.find((r) => r.id === open)

  return (
    <section aria-labelledby="attention-sum-title" className="rounded-card border border-line bg-surface p-4">
      <h2 id="attention-sum-title" className="flex items-center gap-2 text-[16px] font-semibold text-ink">
        Needs your attention
        {total > 0 && <span className="rounded-full bg-warning-light px-2 py-0.5 text-[13px] font-semibold text-warning-text tabular">{total}</span>}
      </h2>

      {rows.length === 0 ? (
        <p className="mt-2 flex items-center gap-2 text-[15px] text-body">
          <CheckCircle2 className="h-5 w-5 text-success" aria-hidden="true" />
          You are all caught up.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-line">
          {rows.map((r) => {
            const Icon = r.icon
            return (
              <li key={r.id}>
                <button type="button" onClick={() => setOpen(r.id)} className="flex min-h-[52px] w-full items-center gap-3 text-left">
                  <Icon className={`h-5 w-5 shrink-0 ${r.color}`} aria-hidden="true" />
                  <span className="flex-1 text-[15px] text-ink">
                    <span className="font-semibold tabular">{r.count}</span> {r.count === 1 ? r.one : r.many}
                  </span>
                  <ChevronRight className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {current && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40" role="dialog" aria-modal="true" aria-labelledby="attention-sheet-title">
          <div className="relative flex max-h-[85vh] w-full flex-col rounded-t-dialog bg-surface shadow-elev-3">
            <div className="flex items-center justify-between border-b border-line px-5 py-3">
              <h3 id="attention-sheet-title" className="text-[18px] font-semibold text-ink">
                {current.title}
              </h3>
              <button type="button" onClick={() => setOpen(null)} className="-mr-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="overflow-y-auto px-5 pb-8">
              <AttentionList
                attention={attention}
                groups={[current.id]}
                onReply={(p) => {
                  setOpen(null)
                  onReply(p)
                }}
                onSchedule={(p) => {
                  setOpen(null)
                  onSchedule(p)
                }}
                onNavigate={() => setOpen(null)}
              />
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
