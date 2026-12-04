'use client'

import { useCallback, useEffect, useImperativeHandle, useRef, useState, forwardRef } from 'react'
import { Check, ChevronDown, FileText, Upload } from 'lucide-react'
import { saveAppointmentDraft } from '@/lib/appointmentApi'
import { getFileLink } from '@/lib/fileApi'
import { sizeText } from '@/lib/imageCompress'

const field = 'w-full resize-y rounded-control border border-line-input bg-surface px-3 py-2.5 text-[15px] text-ink hover:border-muted focus:border-primary'

const title = (g) => (g ? g.charAt(0) + g.slice(1).toLowerCase().replace(/_/g, ' ') : null)
const when = (iso) => new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })

/**
 * The doctor's side panel during a call: the same three things they write up afterwards (summary, prescription, medicines),
 * saved to the server as they type, plus who the patient is and the files shared on this call. `flush()` saves anything
 * still waiting, so ending the call never loses a note.
 */
const SessionNotesPanel = forwardRef(function SessionNotesPanel({ appointmentId, initial, patientInfo, patientName, files, onUpload }, ref) {
  const [summary, setSummary] = useState(initial?.summary || '')
  const [prescription, setPrescription] = useState(initial?.prescription || '')
  const [medicines, setMedicines] = useState(initial?.medicines || '')
  const [status, setStatus] = useState('saved') // 'saved' | 'saving' | 'unsaved' | 'error'
  const [showAbout, setShowAbout] = useState(false)
  const latest = useRef({ summary, prescription, medicines })
  const dirty = useRef(false)
  const inFlight = useRef(null)
  const timer = useRef(null)

  latest.current = { summary, prescription, medicines }

  const save = useCallback(async () => {
    clearTimeout(timer.current)
    if (!dirty.current) return inFlight.current
    dirty.current = false
    setStatus('saving')
    const run = saveAppointmentDraft(appointmentId, latest.current)
      .then(() => setStatus(dirty.current ? 'unsaved' : 'saved'))
      .catch(() => {
        dirty.current = true // try again with the next change or the next flush
        setStatus('error')
      })
    inFlight.current = run
    await run
  }, [appointmentId])

  useImperativeHandle(ref, () => ({ flush: save }), [save])

  const changed = (set) => (e) => {
    set(e.target.value)
    dirty.current = true
    setStatus('unsaved')
    clearTimeout(timer.current)
    timer.current = setTimeout(save, 1200)
  }

  // A tab closed in the middle of typing still keeps what was typed, as far as the browser lets it
  useEffect(() => () => clearTimeout(timer.current), [])

  const openFile = async (f) => {
    try {
      const res = await getFileLink(f.id, { asPatient: false })
      window.open(res.data.url, '_blank', 'noopener,noreferrer')
    } catch {
      // The list refreshes on its own; a failed link can simply be tried again
    }
  }

  const about = [patientInfo?.age ? `${patientInfo.age} years` : null, title(patientInfo?.gender), patientInfo?.city].filter(Boolean).join(' · ')
  const statusText = { saved: 'Saved', saving: 'Saving...', unsaved: 'Unsaved changes', error: 'Not saved. Retrying' }[status]

  return (
    <div className="flex h-full flex-col bg-surface text-ink">
      <div className="flex items-center justify-between gap-3 border-b border-line py-4 pl-5 pr-16 lg:pr-5">
        <h2 className="text-[20px] font-bold leading-[1.2]">Session notes</h2>
        <span className={`flex items-center gap-1.5 text-[13px] ${status === 'error' ? 'text-error' : 'text-muted'}`} role="status">
          {status === 'saved' && <Check className="h-4 w-4 text-success" aria-hidden="true" />}
          {statusText}
        </span>
      </div>

      <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
        <div>
          <button type="button" onClick={() => setShowAbout((v) => !v)} aria-expanded={showAbout} className="flex min-h-[44px] w-full items-center justify-between rounded-control text-left text-[14px] font-semibold text-ink">
            About {patientName || 'the patient'}
            <ChevronDown className={`h-5 w-5 text-muted transition-transform ${showAbout ? 'rotate-180' : ''}`} aria-hidden="true" />
          </button>
          {showAbout && (
            <div className="rounded-control bg-subtle p-3 text-[14px] leading-[1.5] text-body">
              <p>{about || 'No details shared.'}</p>
              {(patientInfo?.issues || []).length > 0 && <p className="mt-1">Needs help with: {patientInfo.issues.join(', ')}</p>}
            </div>
          )}
        </div>

        <div>
          <label htmlFor="note-summary" className="mb-1.5 block text-[13px] font-semibold text-ink">
            Call summary
          </label>
          <textarea id="note-summary" value={summary} onChange={changed(setSummary)} rows={6} maxLength={4000} placeholder="What was discussed and found" className={field} />
        </div>
        <div>
          <label htmlFor="note-rx" className="mb-1.5 block text-[13px] font-semibold text-ink">
            Prescription
          </label>
          <textarea id="note-rx" value={prescription} onChange={changed(setPrescription)} rows={3} maxLength={3000} placeholder="Therapy, exercises or tests advised" className={field} />
        </div>
        <div>
          <label htmlFor="note-meds" className="mb-1.5 block text-[13px] font-semibold text-ink">
            Medicines suggested
          </label>
          <textarea id="note-meds" value={medicines} onChange={changed(setMedicines)} rows={3} maxLength={3000} placeholder="Name, dose and how long, if any" className={field} />
        </div>

        <div>
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-[13px] font-semibold text-ink">Files shared in this call</h3>
            <button type="button" onClick={onUpload} className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-2 text-[13px] font-semibold text-primary hover:bg-primary-light">
              <Upload className="h-4 w-4" aria-hidden="true" />
              Upload prescription
            </button>
          </div>
          {files.length === 0 ? (
            <p className="text-[13px] text-muted">Nothing yet. A report the patient uploads appears here at once.</p>
          ) : (
            <ul className="divide-y divide-line rounded-control border border-line">
              {files.map((f) => (
                <li key={f.id} className="flex items-center gap-3 p-3">
                  <FileText className="h-5 w-5 shrink-0 text-muted" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => openFile(f)} className="block max-w-full truncate text-left text-[14px] font-semibold text-primary hover:text-primary-hover">
                      {f.name}
                    </button>
                    <p className="text-[12px] text-muted tabular">
                      {f.fromMe ? 'You' : patientName || 'Patient'} · {sizeText(f.sizeBytes)} · {when(f.createdAt)}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <p className="border-t border-line px-5 py-3 text-[12px] leading-[1.5] text-muted">After the call you can finish or change these under Appointments. The patient sees them only once you save the write-up.</p>
    </div>
  )
})

export default SessionNotesPanel
