'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { useQuery } from '@tanstack/react-query'
import { Check, X } from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchDoctorProfile, requestAppointment } from '@/lib/doctorApi'
import { fetchPatientProfile } from '@/lib/patientApi'
import { ApiError } from '@/lib/apiClient'
import BusyLabel from '@/components/ui/BusyLabel'

const NOTE_LIMIT = 300

const withTitle = (name = '') => (/^(dr|prof)\.?\s/i.test(name.trim()) ? name.trim() : `Dr. ${name.trim()}`)

/**
 * The one place a patient asks a doctor for an appointment. It states exactly what the doctor will see, because
 * sending the request is the patient's choice to share it. Mounted once on the doctor list page; opened from a
 * doctor card or profile through the store.
 */
export default function RequestAppointmentDialog() {
  const doctorId = usePatientStore((state) => state.requestDialogDoctorId)
  const closeRequestDialog = usePatientStore((state) => state.closeRequestDialog)
  const markRequested = usePatientStore((state) => state.markRequested)
  const patientId = usePatientStore((state) => state.patientProfile?.patientId)

  const [note, setNote] = useState('')
  const [state, setState] = useState('form') // 'form' | 'sending' | 'sent' | 'already'
  const [error, setError] = useState('')
  const closeRef = useRef(null)

  const { data: doctorData } = useQuery({
    queryKey: ['doctor', doctorId],
    queryFn: () => fetchDoctorProfile(doctorId, { usePatientToken: true }),
    enabled: !!doctorId,
  })
  const { data: patientData, isLoading: patientLoading } = useQuery({
    queryKey: ['dashboardProfile', patientId], // same request the dashboard already made, so it is not fetched again
    queryFn: () => fetchPatientProfile(patientId),
    enabled: !!doctorId && !!patientId,
  })

  // A fresh form each time the dialog opens, and Escape closes it
  useEffect(() => {
    if (!doctorId) return
    setNote('')
    setState('form')
    setError('')
    closeRef.current?.focus()
    const onKey = (e) => e.key === 'Escape' && closeRequestDialog()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [doctorId, closeRequestDialog])

  if (!doctorId) return null

  const doctorName = doctorData?.data?.name ? withTitle(doctorData.data.name) : 'the doctor'
  const patient = patientData?.data
  const hasContact = !!(patient?.name && patient?.phone)

  const send = async (e) => {
    e.preventDefault()
    setState('sending')
    setError('')
    try {
      const res = await requestAppointment(doctorId, note)
      markRequested(doctorId)
      setState(res?.data?.alreadyRequested ? 'already' : 'sent')
    } catch (err) {
      setState('form')
      setError(err instanceof ApiError ? err.message : 'Something went wrong. Please try again.')
    }
  }

  const done = state === 'sent' || state === 'already'

  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-ink/40 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-labelledby="request-title">
      <div className="relative max-h-full w-full max-w-md overflow-y-auto rounded-t-dialog bg-surface p-6 shadow-elev-3 sm:rounded-dialog sm:p-8">
        <button
          ref={closeRef}
          type="button"
          onClick={closeRequestDialog}
          className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-ink"
          aria-label="Close"
        >
          <X className="h-5 w-5" aria-hidden="true" />
        </button>

        {done ? (
          <div role="status">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-success-light text-success-text">
              <Check className="h-6 w-6" aria-hidden="true" />
            </span>
            <h2 id="request-title" className="mt-4 text-[22px] font-bold leading-[1.25] text-ink">
              {state === 'already' ? 'You have already asked' : 'Request sent'}
            </h2>
            <p className="mt-2 text-[15px] leading-[1.55] text-body">
              {state === 'already'
                ? `You asked ${doctorName} for an appointment recently. They have your details and will be in touch.`
                : `${doctorName} will contact you on ${patient?.phone || 'your phone number'}. We have also emailed you a copy.`}
            </p>
            <button
              type="button"
              onClick={closeRequestDialog}
              className="mt-6 min-h-[48px] w-full rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
            >
              Done
            </button>
          </div>
        ) : (
          <form onSubmit={send} noValidate>
            <h2 id="request-title" className="pr-10 text-[22px] font-bold leading-[1.25] text-ink">
              Request an appointment
            </h2>
            <p className="mt-1 text-[15px] text-body">with {doctorName}</p>
            <p className="mt-3 rounded-control border border-line px-4 py-3 text-[14px] leading-[1.5] text-body">
              <span className="font-semibold text-ink">This is a video call.</span> The doctor will contact you to agree a time. You
              join from your phone or computer using the link on your appointments page. Nothing to install.
            </p>

            <div className="mt-5 rounded-control bg-subtle p-4">
              <p className="text-[13px] font-medium text-ink">Shared with {doctorName}</p>
              {patientLoading ? (
                <p className="mt-2 text-[14px] text-muted">Loading your details...</p>
              ) : hasContact ? (
                <dl className="mt-2 space-y-1 text-[14px] text-body">
                  <div className="flex gap-2">
                    <dt className="w-14 shrink-0 text-muted">Name</dt>
                    <dd>{patient.name}</dd>
                  </div>
                  <div className="flex gap-2">
                    <dt className="w-14 shrink-0 text-muted">Phone</dt>
                    <dd className="tabular">{patient.phone}</dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-2 text-[14px] text-body">
                  The doctor needs your name and phone number to contact you.{' '}
                  <Link href="/patients/settings" onClick={closeRequestDialog} className="font-semibold text-primary underline">
                    Add them to your account
                  </Link>
                  , then try again.
                </p>
              )}
            </div>

            <div className="mt-5">
              <label htmlFor="request-note" className="mb-1.5 block text-[13px] font-medium text-ink">
                Anything the doctor should know (optional)
              </label>
              <textarea
                id="request-note"
                value={note}
                onChange={(e) => setNote(e.target.value.slice(0, NOTE_LIMIT))}
                rows={3}
                placeholder="For example: what you need help with, or the days and times that suit you."
                className="w-full resize-none rounded-control border border-line-input bg-surface px-3 py-2.5 text-[16px] text-ink hover:border-muted"
              />
              <p className="mt-1 text-right text-[12px] text-muted tabular">
                {note.length}/{NOTE_LIMIT}
              </p>
            </div>

            <p className="mt-2 text-[13px] leading-[1.5] text-muted">
              Only your name, phone number and this note are shared, and only with this doctor.
            </p>

            {error && (
              <p role="alert" className="mt-4 text-[14px] text-error">
                {error}
              </p>
            )}

            <div className="mt-6 flex flex-col gap-2 sm:flex-row-reverse">
              <button
                type="submit"
                disabled={state === 'sending' || !hasContact}
                className="min-h-[48px] flex-1 rounded-control bg-primary px-4 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text"
              >
                {state === 'sending' ? <BusyLabel>Sending...</BusyLabel> : 'Send request'}
              </button>
              <button
                type="button"
                onClick={closeRequestDialog}
                className="min-h-[48px] flex-1 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  )
}
