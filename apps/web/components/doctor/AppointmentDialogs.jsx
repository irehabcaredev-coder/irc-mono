'use client'

import { useEffect, useRef, useState } from 'react'
import { Loader2, Sparkles, Undo2, X } from 'lucide-react'
import { cancelAppointment, rescheduleAppointment, saveAppointmentSummary } from '@/lib/appointmentApi'
import { extractFollowUps, generatePatientSummary, generateSoapNotes } from '@/lib/ircAiApi'
import { ApiError } from '@/lib/apiClient'
import { draftButton, ownNotes } from '@/lib/aiDraft.mjs'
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
  const [aiBusy, setAiBusy] = useState('') // '' | 'soap' | 'patient' | 'followups'
  const [aiHint, setAiHint] = useState('')
  const [followUpPreview, setFollowUpPreview] = useState(null)
  const [draft, setDraft] = useState(null) // { own, ai }: the doctor's notes and what the AI put in their place
  // What is in the form right now, also for an answer that arrives after the doctor typed some more
  const form = useRef(null)
  form.current = { summary, prescription }

  const fill = (notes) => {
    setSummary(notes.summary)
    setPrescription(notes.prescription)
  }

  const showDraft = (change) => {
    const own = ownNotes(form.current, draft)
    const ai = { ...own, ...change(own) }
    setDraft({ own, ai })
    fill(ai)
  }

  const swap = draftButton({ summary, prescription }, draft)
  const swapDraft = () => {
    if (swap === 'back') {
      // Keep the draft as they left it, so a press by mistake loses nothing either
      setDraft({ own: draft.own, ai: { summary, prescription } })
      fill(draft.own)
      setAiHint('Your own notes are back.')
    } else {
      fill(draft.ai)
      setAiHint('This is the AI draft again. Review and edit before saving.')
    }
  }

  const runAiAssist = async (mode) => {
    const own = ownNotes(form.current, draft)
    const sourceText = own.summary.trim() || own.prescription.trim()
    if (sourceText.length < 5) {
      setAiHint('Write a few quick notes in Call summary first, then use AI to structure or simplify them.')
      return
    }
    setAiBusy(mode)
    setAiHint('')
    setError('')
    try {
      const patientCtx = {
        name: appointment.patient?.name || null,
        age: appointment.patient?.age || null,
        preferred_language: 'English',
      }
      if (mode === 'soap') {
        const res = await generateSoapNotes({ raw_notes: sourceText, patient: patientCtx })
        const d = res?.data || res
        const formatted = [
          d.subjective && `Subjective: ${d.subjective}`,
          d.objective && `Objective: ${d.objective}`,
          d.assessment && `Assessment: ${d.assessment}`,
          d.plan && `Plan: ${d.plan}`,
        ].filter(Boolean).join('\n\n')
        if (formatted) showDraft(() => ({ summary: formatted.slice(0, 4000) }))
        setAiHint('SOAP draft ready below. Review and edit before saving.')
      } else if (mode === 'patient') {
        const res = await generatePatientSummary({ clinical_notes: sourceText, patient: patientCtx })
        const d = res?.data || res
        const summaryText = [d.visit_summary, ...(d.key_takeaways || []).map((t) => `- ${t}`)].filter(Boolean).join('\n')
        const exercisesText = (d.home_exercises || []).map((ex) => `${ex.title} (${ex.frequency}): ${ex.instructions}`).join('\n\n')
        if (summaryText || exercisesText) {
          showDraft((notes) => ({
            ...(summaryText ? { summary: summaryText.slice(0, 4000) } : {}),
            ...(exercisesText ? { prescription: [notes.prescription.trim(), exercisesText].filter(Boolean).join('\n\n').slice(0, 3000) } : {}),
          }))
        }
        setAiHint('Patient-friendly draft ready below. Review before saving.')
      } else if (mode === 'followups') {
        const res = await extractFollowUps({ clinical_notes: sourceText })
        setFollowUpPreview(res?.data || res)
      }
    } catch (err) {
      setError(errText(err))
    } finally {
      setAiBusy('')
    }
  }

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

  const aiChipBtn =
    'inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-[13px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50'

  return (
    <Frame titleId="summary-title" title={appointment.summaryUpdatedAt ? 'Edit the summary' : 'Write up this call'} subtitle={`${patientName(appointment)} · ${whenText(appointment.scheduledAt)}`} onClose={onClose}>
      <form onSubmit={save} noValidate>
        <div className="mt-4 rounded-control border border-line bg-subtle p-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[12px] font-semibold text-muted">
              <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
              AI draft assist
            </span>
            <button type="button" disabled={!!aiBusy} onClick={() => runAiAssist('soap')} className={aiChipBtn}>
              {aiBusy === 'soap' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Draft SOAP
            </button>
            <button type="button" disabled={!!aiBusy} onClick={() => runAiAssist('patient')} className={aiChipBtn}>
              {aiBusy === 'patient' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Patient-friendly
            </button>
            <button type="button" disabled={!!aiBusy} onClick={() => runAiAssist('followups')} className={aiChipBtn}>
              {aiBusy === 'followups' && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              Follow-ups
            </button>
          </div>
          {aiHint && (
            <p role="status" className="mt-2 text-[13px] text-body">
              {aiHint}
            </p>
          )}
          {swap && (
            <button
              type="button"
              disabled={!!aiBusy}
              onClick={swapDraft}
              className="mt-2 inline-flex min-h-[44px] items-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-primary transition-colors hover:bg-primary-light disabled:cursor-not-allowed disabled:opacity-50"
            >
              {swap === 'back' ? <Undo2 className="h-4 w-4" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              {swap === 'back' ? 'Put my notes back' : 'Show the AI draft again'}
            </button>
          )}
          {followUpPreview && (
            <div className="mt-2.5 rounded-control border border-line bg-surface p-2.5 text-[13px] text-body">
              {followUpPreview.follow_up_recommended_in_days && (
                <p className="font-semibold text-ink">Suggested follow-up: in {followUpPreview.follow_up_recommended_in_days} days</p>
              )}
              {followUpPreview.patient_tasks?.length > 0 && (
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {followUpPreview.patient_tasks.map((task, idx) => <li key={idx}>{task}</li>)}
                </ul>
              )}
            </div>
          )}
        </div>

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
