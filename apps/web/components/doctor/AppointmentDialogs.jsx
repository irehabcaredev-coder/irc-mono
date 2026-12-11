'use client'

import { useEffect, useRef, useState } from 'react'
import { X } from 'lucide-react'
import { cancelAppointment, rescheduleAppointment, saveAppointmentSummary } from '@/lib/appointmentApi'
import { ApiError } from '@/lib/apiClient'
import BusyLabel from '@/components/ui/BusyLabel'

const field = 'w-full rounded-control border border-line-input bg-surface px-3 py-2.5 text-[16px] text-ink hover:border-muted'
const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
const primaryBtn =
  'min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const secondaryBtn = 'min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'

const patientName = (a) => a.patient?.name || 'the patient'
const whenText = (iso) => new Date(iso).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

/** The frame all three dialogs share: dimmed screen, close button, Escape to leave. */
function Frame({ titleId, title, subtitle, onClose, children }) {
  const closeRef = useRef(null)
  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <div className="relative max-h-full w-full max-w-lg overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button ref={closeRef} type="button" onClick={onClose} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
        <h2 id={titleId} className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
          {title}
        </h2>
        {subtitle && <p className="mt-1 text-[15px] text-body tabular">{subtitle}</p>}
        {children}
      </div>
    </div>
  )
}

const errText = (err) => (err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')

/** After a call: summary, prescription and medicines suggested, as plain text. The patient sees these on the finished appointment. */
export function SummaryDialog({ appointment, onClose, onSaved, onAttachPdf }) {
  const [summary, setSummary] = useState(appointment.summary || '')
  const [prescription, setPrescription] = useState(appointment.prescription || '')
  const [medicines, setMedicines] = useState(appointment.medicines || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (e) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      await saveAppointmentSummary(appointment.id, { summary, prescription, medicines })
      onSaved()
    } catch (err) {
      setError(errText(err))
      setSaving(false)
    }
  }

  const area = (id, label, value, set, max, rows, hint) => (
    <div className="mt-5">
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <textarea id={id} value={value} onChange={(e) => set(e.target.value.slice(0, max))} rows={rows} className={`${field} resize-y`} />
      <p className="mt-1 flex justify-between gap-3 text-[13px] text-muted">
        <span>{hint}</span>
        <span className="tabular">
          {value.length}/{max}
        </span>
      </p>
    </div>
  )

  return (
    <Frame titleId="summary-title" title={appointment.summaryUpdatedAt ? 'Edit the summary' : 'Write up this call'} subtitle={`${patientName(appointment)} · ${whenText(appointment.scheduledAt)}`} onClose={onClose}>
      <form onSubmit={save} noValidate>
        {area('sum-summary', 'Call summary', summary, setSummary, 4000, 5, 'What was discussed and found.')}
        {area('sum-rx', 'Prescription', prescription, setPrescription, 3000, 3, 'Therapy, exercises or tests advised.')}
        {area('sum-meds', 'Medicines suggested', medicines, setMedicines, 3000, 3, 'Name, dose and how long, if any.')}

        <p className="mt-4 text-[13px] leading-[1.5] text-muted">The patient sees this on their finished appointment. Need to share a signed prescription? Attach it as a PDF.</p>
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-error">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? <BusyLabel>Saving...</BusyLabel> : 'Save'}
          </button>
          <button type="button" onClick={onAttachPdf} className={secondaryBtn}>
            Attach a PDF
          </button>
        </div>
      </form>
    </Frame>
  )
}

const toLocalInput = (d) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Moving an appointment to a new time. The length of the call is kept; the patient is told. */
export function RescheduleDialog({ appointment, onClose, onDone }) {
  const minutes = Math.max(15, Math.round((new Date(appointment.scheduledEnd) - new Date(appointment.scheduledAt)) / 60000))
  const [start, setStart] = useState(toLocalInput(new Date(appointment.scheduledAt)))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const save = async (e) => {
    e.preventDefault()
    const from = new Date(start)
    if (isNaN(from.getTime()) || from <= new Date()) {
      setError('Choose a time in the future')
      return
    }
    setSaving(true)
    setError('')
    try {
      await rescheduleAppointment(appointment.id, from.toISOString(), new Date(from.getTime() + minutes * 60000).toISOString())
      onDone()
    } catch (err) {
      setError(errText(err))
      setSaving(false)
    }
  }

  return (
    <Frame titleId="resched-title" title="Change the time" subtitle={`${patientName(appointment)} · now ${whenText(appointment.scheduledAt)}`} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <div className="mt-5">
          <label htmlFor="resched-start" className={labelCls}>
            New date and time
          </label>
          <input id="resched-start" type="datetime-local" value={start} min={toLocalInput(new Date())} onChange={(e) => setStart(e.target.value)} className={`${field} min-h-[48px]`} />
          <p className="mt-1 text-[13px] text-muted">The call stays {minutes} minutes long. The patient is emailed the new time.</p>
        </div>
        {error && (
          <p role="alert" className="mt-3 text-[14px] text-error">
            {error}
          </p>
        )}
        <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
          <button type="submit" disabled={saving} className={primaryBtn}>
            {saving ? <BusyLabel>Saving...</BusyLabel> : 'Change time'}
          </button>
          <button type="button" onClick={onClose} className={secondaryBtn}>
            Keep the current time
          </button>
        </div>
      </form>
    </Frame>
  )
}

/** Cancelling an appointment still to come. It says what happens, because the patient is emailed straight away. */
export function CancelDialog({ appointment, onClose, onDone }) {
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  const confirm = async () => {
    setSaving(true)
    setError('')
    try {
      await cancelAppointment(appointment.id, reason.trim())
      onDone()
    } catch (err) {
      setError(errText(err))
      setSaving(false)
    }
  }

  return (
    <Frame titleId="cancel-title" title="Cancel this appointment?" subtitle={`${patientName(appointment)} · ${whenText(appointment.scheduledAt)}`} onClose={onClose}>
      <div className="mt-5">
        <label htmlFor="cancel-reason" className={labelCls}>
          Note for the patient (optional)
        </label>
        <textarea id="cancel-reason" value={reason} onChange={(e) => setReason(e.target.value.slice(0, 300))} rows={3} className={`${field} resize-none`} />
        <p className="mt-1 text-[13px] text-muted">The patient is emailed straight away. This cannot be undone.</p>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-error">
          {error}
        </p>
      )}
      <div className="mt-5 flex flex-col gap-2 sm:flex-row-reverse">
        <button type="button" onClick={confirm} disabled={saving} className="min-h-[48px] flex-1 rounded-control bg-error px-4 text-[14px] font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-60">
          {saving ? <BusyLabel>Cancelling...</BusyLabel> : 'Cancel appointment'}
        </button>
        <button type="button" onClick={onClose} className={secondaryBtn}>
          Keep it
        </button>
      </div>
    </Frame>
  )
}
