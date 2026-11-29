'use client'

import { useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

const DAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const mondayOf = (d) => addDays(startOfDay(d), -((d.getDay() + 6) % 7))

const timeOf = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

/**
 * A small calendar: the week by default, switchable to the month. A dot marks a day with appointments; tapping a day
 * lists that day's appointments below.
 */
export default function DoctorCalendar({ appointments = [], onOpenNotes, selected: selectedProp, onSelect, hideList = false }) {
  const today = startOfDay(new Date())
  const [view, setView] = useState('week') // 'week' | 'month'
  const [cursor, setCursor] = useState(today) // any day inside the period being looked at
  const [selectedOwn, setSelectedOwn] = useState(today)
  // The page can own the selected day (the Appointments screen filters its list by it)
  const selected = selectedProp ?? selectedOwn
  const setSelected = (d) => (onSelect ? onSelect(d) : setSelectedOwn(d))

  const live = useMemo(() => appointments.filter((a) => a.status !== 'CANCELLED'), [appointments])
  const countOn = (day) => live.filter((a) => sameDay(new Date(a.scheduledAt), day)).length

  const days = useMemo(() => {
    if (view === 'week') {
      const start = mondayOf(cursor)
      return Array.from({ length: 7 }, (_, i) => addDays(start, i))
    }
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1)
    const start = mondayOf(first)
    const weeks = Math.ceil(((first.getDay() + 6) % 7 + new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate()) / 7)
    return Array.from({ length: weeks * 7 }, (_, i) => addDays(start, i))
  }, [view, cursor])

  const move = (dir) =>
    setCursor((c) => (view === 'week' ? addDays(c, dir * 7) : new Date(c.getFullYear(), c.getMonth() + dir, 1)))

  const title =
    view === 'week'
      ? `${days[0].toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })} – ${days[6].toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
      : cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })

  const dayList = live.filter((a) => sameDay(new Date(a.scheduledAt), selected)).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))

  const iconBtn = 'flex h-11 w-11 items-center justify-center rounded-control text-body hover:bg-subtle'

  return (
    <section aria-labelledby="cal-title" className="rounded-card border border-line bg-surface p-4 sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 id="cal-title" className="text-[16px] font-semibold text-ink">
          Calendar
        </h2>
        <div role="group" aria-label="Calendar view" className="flex rounded-control border border-line-strong p-0.5">
          {[['week', 'Week'], ['month', 'Month']].map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setView(id)}
              aria-pressed={view === id}
              className={`min-h-[36px] rounded-[6px] px-3 text-[13px] font-semibold ${view === id ? 'bg-primary text-white' : 'text-body hover:bg-subtle'}`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => move(-1)} className={iconBtn} aria-label={view === 'week' ? 'Previous week' : 'Previous month'}>
          <ChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>
        <p className="text-[14px] font-semibold text-ink tabular" aria-live="polite">
          {title}
        </p>
        <button type="button" onClick={() => move(1)} className={iconBtn} aria-label={view === 'week' ? 'Next week' : 'Next month'}>
          <ChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div className="mt-1 grid grid-cols-7 text-center text-[11px] font-semibold uppercase tracking-wide text-muted" aria-hidden="true">
        {DAY_LABELS.map((d) => (
          <span key={d} className="py-1">
            {d}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1">
        {days.map((day) => {
          const n = countOn(day)
          const isToday = sameDay(day, today)
          const isSelected = sameDay(day, selected)
          const outside = view === 'month' && day.getMonth() !== cursor.getMonth()
          return (
            <button
              key={day.toISOString()}
              type="button"
              onClick={() => setSelected(day)}
              aria-pressed={isSelected}
              aria-label={`${day.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}${n ? `, ${n} appointment${n > 1 ? 's' : ''}` : ''}`}
              className={`mx-auto flex h-11 w-11 flex-col items-center justify-center rounded-full text-[14px] tabular ${
                isSelected ? 'bg-primary text-white' : isToday ? 'bg-primary-light font-semibold text-primary' : outside ? 'text-muted' : 'text-ink hover:bg-subtle'
              }`}
            >
              {day.getDate()}
              <span className={`mt-0.5 h-1 w-1 rounded-full ${n ? (isSelected ? 'bg-white' : 'bg-primary') : 'bg-transparent'}`} aria-hidden="true" />
            </button>
          )
        })}
      </div>

      {!sameDay(selected, today) && (
        <button
          type="button"
          onClick={() => {
            setSelected(today)
            setCursor(today)
          }}
          className="mt-1 min-h-[36px] rounded-control px-2 text-[13px] font-semibold text-primary hover:text-primary-hover"
        >
          Back to today
        </button>
      )}

      {!hideList && (
      <div className="mt-3 border-t border-line pt-3">
        <p className="text-[13px] font-medium text-muted">
          {sameDay(selected, today) ? 'Today' : selected.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
        </p>
        {dayList.length === 0 ? (
          <p className="mt-1 text-[14px] text-body">No appointments.</p>
        ) : (
          <ul className="mt-1 space-y-1">
            {dayList.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 py-1 text-[14px]">
                <span className="min-w-0 truncate text-ink">
                  <span className="tabular font-semibold">{timeOf(a.scheduledAt)}</span> · {a.patient?.name || 'Patient'}
                </span>
                {onOpenNotes && a.patient?.id && (
                  <button type="button" onClick={() => onOpenNotes(a.patient.id, a.patient.name || 'Patient')} className="min-h-[36px] shrink-0 rounded-control px-2 text-[13px] font-semibold text-primary hover:text-primary-hover">
                    Notes
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
      )}
    </section>
  )
}
