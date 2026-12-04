'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Copy, X } from 'lucide-react'
import { scheduleAppointment } from '@/lib/doctorApi'
import SelectMenu from '@/components/ui/SelectMenu'

const LENGTHS = [15, 30, 45, 60].map((m) => ({ value: String(m), label: `${m} minutes` }))
const field = 'min-h-[48px] w-full rounded-control border border-line-input bg-surface px-3 text-[16px] text-ink hover:border-muted'
const label = 'mb-1.5 block text-[13px] font-medium text-ink'

const toLocalInput = (d) => {
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/** Book a video appointment with a patient: when, for how long, what to call it. The patient is emailed the details. */
export default function ScheduleMeetingModal({ isOpen, onClose, patientId, patientName }) {
  const [start, setStart] = useState('')
  const [minutes, setMinutes] = useState('30')
  const [meetingName, setMeetingName] = useState('Consultation')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [meetingLink, setMeetingLink] = useState('')
  const [copied, setCopied] = useState(false)
  const closeRef = useRef(null)

  const close = () => {
    onClose()
    setStart('')
    setMinutes('30')
    setMeetingName('Consultation')
    setError('')
    setMeetingLink('')
    setCopied(false)
  }

  useEffect(() => {
    if (!isOpen) return
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && close()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen])

  if (!isOpen) return null

  const submit = async (e) => {
    e.preventDefault()
    const from = new Date(start)
    if (isNaN(from.getTime())) return setError('Choose a date and time')
    if (from <= new Date()) return setError('Choose a time in the future')
    setSaving(true)
    setError('')
    try {
      const to = new Date(from.getTime() + Number(minutes) * 60000)
      const response = await scheduleAppointment(patientId, from.toISOString(), to.toISOString(), meetingName.trim() || 'Consultation')
      if (response?.success) {
        // Share the main-site address: patients sign in there, not on the doctor domain
        const siteUrl = process.env.NEXT_PUBLIC_MAIN_URL || window.location.origin
        setMeetingLink(`${siteUrl}/meeting/${response.data.id}`)
      } else {
        setError(response?.message || 'Could not schedule the appointment')
      }
    } catch (err) {
      setError(err.message || 'Could not schedule the appointment')
    } finally {
      setSaving(false)
    }
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(meetingLink)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // The link is on screen to copy by hand
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="schedule-title">
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button ref={closeRef} type="button" onClick={close} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {meetingLink ? (
          <div role="status">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-light text-success-text">
              <Check className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="schedule-title" className="mt-4 text-[22px] font-bold leading-[1.25] text-ink">
              Appointment scheduled
            </h2>
            <p className="mt-2 text-[15px] leading-[1.55] text-body">{patientName || 'The patient'} has been emailed the time and the link to join.</p>
            <div className="mt-4 flex items-center gap-2">
              <input readOnly value={meetingLink} aria-label="Meeting link" onFocus={(e) => e.target.select()} className="min-h-[44px] min-w-0 flex-1 rounded-control border border-line-input bg-subtle px-3 text-[14px] text-ink" />
              <button type="button" onClick={copy} className="inline-flex min-h-[44px] items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink hover:bg-subtle">
                {copied ? <Check className="h-4 w-4 text-success" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            </div>
            <button type="button" onClick={close} className="mt-6 min-h-[48px] w-full rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={submit} noValidate>
            <h2 id="schedule-title" className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
              Schedule an appointment
            </h2>
            <p className="mt-1 text-[15px] text-body">with {patientName || 'the patient'}</p>

            <div className="mt-5 space-y-5">
              <div>
                <label htmlFor="sched-name" className={label}>
                  What is it for
                </label>
                <input id="sched-name" value={meetingName} onChange={(e) => setMeetingName(e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="sched-start" className={label}>
                  Date and time
                </label>
                <input id="sched-start" type="datetime-local" value={start} min={toLocalInput(new Date())} onChange={(e) => setStart(e.target.value)} className={field} />
              </div>
              <div>
                <label htmlFor="sched-length" className={label}>
                  Length
                </label>
                <SelectMenu id="sched-length" value={minutes} onChange={setMinutes} options={LENGTHS} />
              </div>
            </div>

            {error && (
              <p role="alert" className="mt-4 text-[14px] text-error">
                {error}
              </p>
            )}
            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="submit" disabled={saving} className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text">
                {saving ? 'Scheduling...' : 'Schedule'}
              </button>
              <button type="button" onClick={close} className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
