'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { requestAppointmentChange } from '@/lib/appointmentApi'
import { ApiError } from '@/lib/apiClient'
import BusyLabel from '@/components/ui/BusyLabel'

const NOTE_LIMIT = 300

const OPTIONS = [
  { value: 'RESCHEDULE', label: 'Reschedule', hint: 'You would like a different time.' },
  { value: 'CANCEL', label: 'Cancel', hint: 'You no longer need this appointment.' },
]

/**
 * A patient asking their doctor to cancel or reschedule. It says plainly that this is a request, because the doctor
 * decides and the appointment stays as it is until they do.
 */
export default function ChangeRequestDialog({ appointment, doctorName, onClose }) {
  const queryClient = useQueryClient()
  const [type, setType] = useState('RESCHEDULE')
  const [note, setNote] = useState('')
  const [state, setState] = useState('form') // 'form' | 'sending' | 'sent'
  const [error, setError] = useState('')
  const closeRef = useRef(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const when = new Date(appointment.scheduledAt).toLocaleString('en-IN', { weekday: 'long', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  const send = async (e) => {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      await requestAppointmentChange(appointment.id, type, note.trim())
      await queryClient.invalidateQueries({ queryKey: ['patientAppointments'] })
      setState('sent')
    } catch (err) {
      setState('form')
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    }
  }

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="change-title">
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button ref={closeRef} type="button" onClick={onClose} className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink" aria-label="Close">
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {state === 'sent' ? (
          <div role="status">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-light text-success-text">
              <Check className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="change-title" className="mt-4 text-[22px] font-bold leading-[1.25] text-ink">
              Request sent
            </h2>
            <p className="mt-2 text-[15px] leading-[1.55] text-body">
              {doctorName} has been told. Your appointment stays as it is until they confirm, and they may contact you to agree a new time. We have also emailed you a copy.
            </p>
            <button type="button" onClick={onClose} className="mt-6 min-h-[48px] w-full rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed">
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={send} noValidate>
            <h2 id="change-title" className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
              Change this appointment
            </h2>
            <p className="mt-1 text-[15px] text-body tabular">
              {when} with {doctorName}
            </p>

            <fieldset className="mt-5">
              <legend className="mb-2 text-[13px] font-medium text-ink">What would you like to do?</legend>
              <div className="space-y-2">
                {OPTIONS.map((o) => (
                  <label key={o.value} className={`flex min-h-[56px] cursor-pointer items-start gap-3 rounded-control border p-3 ${type === o.value ? 'border-primary bg-primary-light' : 'border-line-strong bg-surface hover:bg-subtle'}`}>
                    <input type="radio" name="change-type" value={o.value} checked={type === o.value} onChange={() => setType(o.value)} className="mt-1 h-4 w-4" />
                    <span>
                      <span className="block text-[15px] font-semibold text-ink">{o.label}</span>
                      <span className="block text-[13px] text-body">{o.hint}</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <div className="mt-5">
              <label htmlFor="change-note" className="mb-1.5 block text-[13px] font-medium text-ink">
                {type === 'RESCHEDULE' ? 'Days or times that suit you (optional)' : 'Reason (optional)'}
              </label>
              <textarea id="change-note" value={note} onChange={(e) => setNote(e.target.value.slice(0, NOTE_LIMIT))} rows={3} className="w-full resize-none rounded-control border border-line-input bg-surface px-3 py-2.5 text-[16px] text-ink hover:border-muted" />
              <p className="mt-1 text-right text-[13px] text-muted tabular">
                {note.length}/{NOTE_LIMIT}
              </p>
            </div>

            <p className="mt-2 text-[13px] leading-[1.5] text-muted">This is a request. Nothing changes until the specialist confirms.</p>

            {error && (
              <p role="alert" className="mt-4 text-[14px] text-error">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <button type="submit" disabled={state === 'sending'} className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text">
                {state === 'sending' ? <BusyLabel>Sending...</BusyLabel> : 'Send request'}
              </button>
              <button type="button" onClick={onClose} className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle">
                Keep appointment
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
