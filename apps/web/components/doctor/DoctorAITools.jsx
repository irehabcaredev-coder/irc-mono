'use client'

import { useState } from 'react'
import {
  FileText,
  HeartHandshake,
  CalendarCheck,
  ClipboardList,
  FileSearch,
  FileDown,
  Stethoscope,
  UserCheck,
  MessageSquareText,
  Loader2,
  Copy,
  Check,
  Sparkles,
} from 'lucide-react'
import {
  generateSoapNotes,
  generatePatientSummary,
  extractFollowUps,
  draftCarePlan,
  explainMedicalReport,
  downloadProgressReportPdf,
  generateProgressReportJson,
  generatePreVisitBrief,
  qualifyLeadWithAi,
  runMessagingAssist,
} from '@/lib/ircAiApi'

const TOOLS = [
  { id: 'soap', label: 'SOAP Notes', icon: FileText },
  { id: 'summary', label: 'Patient Summary', icon: HeartHandshake },
  { id: 'followups', label: 'Follow-Ups', icon: CalendarCheck },
  { id: 'careplan', label: 'Care Plan & Referral', icon: ClipboardList },
  { id: 'report', label: 'Report Explainer', icon: FileSearch },
  { id: 'pdf', label: 'Progress Report PDF', icon: FileDown },
  { id: 'brief', label: 'Pre-Visit Brief', icon: Stethoscope },
  { id: 'lead', label: 'Lead Qualifier', icon: UserCheck },
  { id: 'messaging', label: 'Messaging Assist', icon: MessageSquareText },
]

export default function DoctorAITools() {
  const [activeTool, setActiveTool] = useState('soap')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)
  const [copiedKey, setCopiedKey] = useState(null)

  // Shared / tool-specific inputs with realistic defaults for quick testing
  const [rawNotes, setRawNotes] = useState(
    '31M reports 6-month trouble understanding speech in noisy restaurants and meetings. No ear pain or vertigo. Needs updated PTA + speech audiometry. Keep 2-week listening diary. Follow up in 14 days.'
  )
  const [language, setLanguage] = useState('English')
  const [apptDate, setApptDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [docType, setDocType] = useState('therapy_plan')

  // Report explainer
  const [reportFile, setReportFile] = useState(null)
  const [reportText, setReportText] = useState('Right Ear PTA: 35 dB HL. Left Ear PTA: 32 dB HL. Mild high-frequency dip at 4-8 kHz (45-50 dB HL).')
  const [audience, setAudience] = useState('both')

  // Progress PDF
  const [pdfPatientName, setPdfPatientName] = useState('Aarav Mehta')
  const [pdfPatientAge, setPdfPatientAge] = useState('31')
  const [pdfSessionsText, setPdfSessionsText] = useState(
    '2026-11-12 | Initial Hearing Evaluation: Reported 6mo difficulty in noisy settings. Ordered PTA & started listening diary.\n2026-11-26 | Audiogram Review: Confirmed mild bilateral high-frequency loss. Started communication positioning & daily focus exercises.'
  )

  // Pre-visit brief
  const [briefName, setBriefName] = useState('Aarav Mehta')
  const [briefNote, setBriefNote] = useState('Struggling to follow conversations in noisy meetings; completed PTA last week.')
  const [briefHistory, setBriefHistory] = useState('Completed initial hearing evaluation 2 weeks ago; listening diary logged.')

  // Lead qualifier
  const [leadCity, setLeadCity] = useState('Mumbai')
  const [leadIssues, setLeadIssues] = useState('Hearing loss, Difficulty in noisy places')
  const [leadNote, setLeadNote] = useState('Looking for an Audiologist in Mumbai who speaks Hindi/English for a hearing test review.')

  // Messaging assist
  const [msgTone, setMsgTone] = useState('warm')
  const [msgThread, setMsgThread] = useState(
    'patient: Hi Doctor, should I upload my old audiogram before tomorrow’s session?\ndoctor: Yes please, that will help us compare!\npatient: Uploaded it now. Also, my meeting fatigue dropped from 8/10 to 5/10 with the positioning tips.'
  )

  const selectTool = (id) => {
    setActiveTool(id)
    setError('')
    setResult(null)
    setCopiedKey(null)
  }

  const copyText = (text, key = 'main') => {
    if (!text) return
    navigator.clipboard?.writeText(text)
    setCopiedKey(key)
    setTimeout(() => setCopiedKey(null), 1800)
  }

  const runAction = async (fn) => {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fn()
      setResult(res)
    } catch (err) {
      setError(err?.message || 'Something went wrong while calling the AI service.')
    } finally {
      setLoading(false)
    }
  }

  const parseSessions = () =>
    pdfSessionsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [datePart, ...rest] = line.split('|')
        const hasDate = /^\d{4}-\d{2}-\d{2}$/.test(datePart.trim())
        return {
          session_date: hasDate ? datePart.trim() : new Date().toISOString().slice(0, 10),
          summary: hasDate ? rest.join('|').trim() || 'Session completed.' : line,
        }
      })

  const handleDownloadPdf = async () => {
    setLoading(true)
    setError('')
    try {
      const { blob, filename } = await downloadProgressReportPdf({
        patient_name: pdfPatientName || 'Patient',
        patient_age: pdfPatientAge ? Number(pdfPatientAge) : undefined,
        sessions: parseSessions(),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      document.body.appendChild(a)
      a.click()
      a.remove()
      URL.revokeObjectURL(url)
      setResult({ downloadedPdf: filename })
    } catch (err) {
      setError(err?.message || 'Failed to generate PDF.')
    } finally {
      setLoading(false)
    }
  }

  const inputCls = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary-blue focus:outline-none'
  const btnCls =
    'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50'

  const data = result?.data

  return (
    <div className="space-y-6">
      {/* Tool Selector Pills */}
      <div className="flex flex-wrap gap-2">
        {TOOLS.map((t) => {
          const Icon = t.icon
          const active = activeTool === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTool(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'border-primary-blue bg-primary-blue text-white'
                  : 'border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
              }`}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          )
        })}
      </div>

      {/* Main Workspace Card */}
      <div className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-5">
        {activeTool === 'soap' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Auto-Drafted Clinical / SOAP Notes</h2>
              <p className="text-sm text-gray-600">Paste shorthand bullets or rough consultation notes to generate a structured SOAP draft.</p>
            </div>
            <textarea rows={4} value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} className={inputCls} />
            <button
              type="button"
              disabled={loading || !rawNotes.trim()}
              onClick={() => runAction(() => generateSoapNotes({ raw_notes: rawNotes }))}
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Draft SOAP Notes
            </button>
          </>
        )}

        {activeTool === 'summary' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Patient-Friendly Summary & Home Exercise Plan</h2>
              <p className="text-sm text-gray-600">Turn clinical notes into a plain-language takeaway with structured home exercises.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Clinical Notes</label>
                <textarea rows={4} value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Preferred Language</label>
                <select value={language} onChange={(e) => setLanguage(e.target.value)} className={inputCls}>
                  {['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Bengali', 'Gujarati', 'Kannada'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
            <button
              type="button"
              disabled={loading || !rawNotes.trim()}
              onClick={() =>
                runAction(() => generatePatientSummary({ clinical_notes: rawNotes, patient: { preferred_language: language } }))
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Patient Summary
            </button>
          </>
        )}

        {activeTool === 'followups' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Follow-Up & Task Extraction</h2>
              <p className="text-sm text-gray-600">Extract follow-up dates, patient tasks, doctor tasks, and requested documents.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Session Notes</label>
                <textarea rows={4} value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Appointment Date</label>
                <input type="date" value={apptDate} onChange={(e) => setApptDate(e.target.value)} className={inputCls} />
              </div>
            </div>
            <button
              type="button"
              disabled={loading || !rawNotes.trim()}
              onClick={() => runAction(() => extractFollowUps({ clinical_notes: rawNotes, appointment_date: apptDate }))}
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Extract Follow-Ups
            </button>
          </>
        )}

        {activeTool === 'careplan' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Care-Plan & Referral Drafting</h2>
              <p className="text-sm text-gray-600">Draft a structured therapy plan, hearing-aid checklist, or ENT referral letter.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Document Type</label>
                <select value={docType} onChange={(e) => setDocType(e.target.value)} className={inputCls}>
                  <option value="therapy_plan">Therapy Plan</option>
                  <option value="hearing_aid_checklist">Hearing-Aid Checklist</option>
                  <option value="ent_referral">ENT Referral Letter</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Clinical Notes</label>
                <textarea rows={4} value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} className={inputCls} />
              </div>
            </div>
            <button
              type="button"
              disabled={loading || !rawNotes.trim()}
              onClick={() => runAction(() => draftCarePlan({ doc_type: docType, clinical_notes: rawNotes }))}
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Draft
            </button>
          </>
        )}

        {activeTool === 'report' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Audiogram & Medical Report Explainer</h2>
              <p className="text-sm text-gray-600">Upload a JPG/PNG/PDF report or paste report text for a clinical digest and patient explanation.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Upload Report (JPG, PNG, PDF — optional)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Audience</label>
                <select value={audience} onChange={(e) => setAudience(e.target.value)} className={inputCls}>
                  <option value="both">Both (Doctor + Patient)</option>
                  <option value="doctor">Doctor Digest Only</option>
                  <option value="patient">Patient Explanation Only</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Or Paste Report Text</label>
              <textarea rows={3} value={reportText} onChange={(e) => setReportText(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading || (!reportFile && !reportText.trim())}
              onClick={() =>
                runAction(() =>
                  explainMedicalReport({ file: reportFile, reportText, audience, role: 'doctor' })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Analyze Report
            </button>
          </>
        )}

        {activeTool === 'pdf' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Multi-Session Progress Report (PDF)</h2>
              <p className="text-sm text-gray-600">Combine session records into a downloadable clinical PDF for parents, schools, or referrals.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient Name</label>
                <input value={pdfPatientName} onChange={(e) => setPdfPatientName(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient Age</label>
                <input type="number" value={pdfPatientAge} onChange={(e) => setPdfPatientAge(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Sessions (one per line: YYYY-MM-DD | Summary)</label>
              <textarea rows={4} value={pdfSessionsText} onChange={(e) => setPdfSessionsText(e.target.value)} className={inputCls} />
            </div>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={loading} onClick={handleDownloadPdf} className={btnCls}>
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileDown className="h-4 w-4" />}
                Download Progress Report PDF
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() =>
                  runAction(() =>
                    generateProgressReportJson({
                      patient_name: pdfPatientName || 'Patient',
                      patient_age: pdfPatientAge ? Number(pdfPatientAge) : undefined,
                      sessions: parseSessions(),
                    })
                  )
                }
                className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-50"
              >
                Preview Summary
              </button>
            </div>
          </>
        )}

        {activeTool === 'brief' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Pre-Visit Doctor Brief</h2>
              <p className="text-sm text-gray-600">Generate a scannable 5-part clinical brief before joining a consultation.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient Name</label>
                <input value={briefName} onChange={(e) => setBriefName(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Appointment Request Note</label>
                <input value={briefNote} onChange={(e) => setBriefNote(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Prior Session / Context Notes</label>
              <textarea rows={3} value={briefHistory} onChange={(e) => setBriefHistory(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                runAction(() =>
                  generatePreVisitBrief({
                    patient_name: briefName,
                    appointment_request_note: briefNote,
                    prior_session_summaries: briefHistory ? [briefHistory] : [],
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Generate Pre-Visit Brief
            </button>
          </>
        )}

        {activeTool === 'lead' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Upgraded Lead Qualification</h2>
              <p className="text-sm text-gray-600">Score how well an incoming patient lead matches your specialty, languages, and location.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Patient City</label>
                <input value={leadCity} onChange={(e) => setLeadCity(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Reported Issues (comma-separated)</label>
                <input value={leadIssues} onChange={(e) => setLeadIssues(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Patient Request Note</label>
              <textarea rows={3} value={leadNote} onChange={(e) => setLeadNote(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                runAction(() =>
                  qualifyLeadWithAi({
                    patient_city: leadCity,
                    patient_issues: leadIssues.split(',').map((s) => s.trim()).filter(Boolean),
                    appointment_request_note: leadNote,
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Qualify Lead
            </button>
          </>
        )}

        {activeTool === 'messaging' && (
          <>
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Smart Messaging Assist</h2>
              <p className="text-sm text-gray-600">Summarize a patient thread and draft empathetic replies ready to send.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Reply Tone</label>
                <select value={msgTone} onChange={(e) => setMsgTone(e.target.value)} className={inputCls}>
                  <option value="warm">Warm</option>
                  <option value="concise">Concise</option>
                  <option value="clinical">Clinical</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-medium text-gray-700">Message Thread (prefix lines with patient: or doctor:)</label>
                <textarea rows={4} value={msgThread} onChange={(e) => setMsgThread(e.target.value)} className={inputCls} />
              </div>
            </div>
            <button
              type="button"
              disabled={loading || !msgThread.trim()}
              onClick={() => {
                const messages = msgThread
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean)
                  .map((line) => {
                    const lower = line.toLowerCase()
                    if (lower.startsWith('doctor:')) return { sender: 'doctor', content: line.slice(7).trim() }
                    if (lower.startsWith('patient:')) return { sender: 'patient', content: line.slice(8).trim() }
                    return { sender: 'patient', content: line }
                  })
                runAction(() => runMessagingAssist({ mode: 'both', tone: msgTone, messages }))
              }}
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Summarize & Suggest Replies
            </button>
          </>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {result?.downloadedPdf && (
          <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-800">
            Downloaded <strong>{result.downloadedPdf}</strong>!
          </div>
        )}

        {/* Structured Result Display */}
        {data && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 sm:p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wide text-primary-blue">
                AI Output {result?.model_used ? `· ${result.model_used}` : ''} {result?.is_draft ? '· Clinician Draft' : ''}
              </span>
              {(data.draft_markdown || data.visit_summary || data.summary) && (
                <button
                  type="button"
                  onClick={() => copyText(data.draft_markdown || data.visit_summary || data.summary, 'main')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-2.5 py-1 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  {copiedKey === 'main' ? <Check className="h-3.5 w-3.5 text-green-600" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedKey === 'main' ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>

            {activeTool === 'soap' && (
              <div className="grid gap-3 sm:grid-cols-2 text-sm">
                <div className="sm:col-span-2 rounded-lg bg-white p-3 border border-gray-200">
                  <div className="text-xs font-semibold text-gray-500">Chief Complaint</div>
                  <p className="mt-1 text-gray-900">{data.chief_complaint}</p>
                </div>
                {['subjective', 'objective', 'assessment', 'plan'].map((k) => (
                  <div key={k} className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-primary-blue">{k}</div>
                    <p className="mt-1 whitespace-pre-line text-gray-800">{data[k]}</p>
                  </div>
                ))}
              </div>
            )}

            {activeTool === 'summary' && (
              <div className="space-y-3 text-sm">
                <p className="rounded-lg bg-white p-3 border border-gray-200 text-gray-800">{data.greeting} {data.visit_summary}</p>
                {data.home_exercises?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase text-gray-600">Home Exercise Plan</div>
                    {data.home_exercises.map((ex, i) => (
                      <div key={i} className="rounded-lg bg-white p-3 border border-gray-200">
                        <div className="font-semibold text-gray-900">{ex.title} <span className="text-xs font-normal text-primary-blue">({ex.frequency})</span></div>
                        <p className="mt-1 text-gray-700">{ex.instructions}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTool === 'followups' && (
              <div className="grid gap-3 sm:grid-cols-3 text-sm">
                <div className="sm:col-span-3 rounded-lg bg-white p-3 border border-gray-200">
                  <strong>Recommended Follow-Up:</strong>{' '}
                  {data.follow_up_recommended_in_days ? `In ${data.follow_up_recommended_in_days} days (${data.suggested_date || ''})` : 'Not specified'}
                </div>
                {[
                  ['Patient Tasks', data.patient_tasks],
                  ['Doctor Tasks', data.doctor_tasks],
                  ['Requested Documents', data.requested_documents],
                ].map(([label, list]) => (
                  <div key={label} className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-gray-500">{label}</div>
                    <ul className="mt-1.5 list-disc pl-4 space-y-1 text-gray-800">
                      {(list || []).map((item, idx) => <li key={idx}>{item}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {activeTool === 'careplan' && (
              <div className="space-y-3 text-sm">
                <div className="rounded-lg bg-white p-3 border border-gray-200">
                  <div className="font-semibold text-gray-900">{data.title}</div>
                  <p className="mt-1 text-gray-700">{data.summary}</p>
                </div>
                {(data.sections || []).map((sec, i) => (
                  <div key={i} className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="font-semibold text-primary-blue">{sec.heading}</div>
                    <ul className="mt-1 list-disc pl-5 space-y-1 text-gray-800">
                      {(sec.items || []).map((it, j) => <li key={j}>{it}</li>)}
                    </ul>
                  </div>
                ))}
              </div>
            )}

            {activeTool === 'report' && (
              <div className="space-y-3 text-sm">
                <div className="font-semibold text-gray-900">{data.document_type}</div>
                {data.extracted_findings?.length > 0 && (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {data.extracted_findings.map((f, i) => (
                      <div key={i} className="rounded-lg bg-white p-3 border border-gray-200">
                        <div className="text-xs text-gray-500">{f.label}</div>
                        <div className="font-semibold text-gray-900">{f.value}</div>
                        {f.interpretation && <div className="text-xs text-primary-blue mt-0.5">{f.interpretation}</div>}
                      </div>
                    ))}
                  </div>
                )}
                {data.doctor_digest && (
                  <div className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-primary-blue">Doctor Clinical Digest</div>
                    <p className="mt-1 text-gray-800">{data.doctor_digest}</p>
                  </div>
                )}
                {data.patient_explanation && (
                  <div className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-green-700">Patient-Friendly Explanation</div>
                    <p className="mt-1 text-gray-800">{data.patient_explanation}</p>
                  </div>
                )}
              </div>
            )}

            {activeTool === 'pdf' && (
              <div className="space-y-2 text-sm rounded-lg bg-white p-4 border border-gray-200">
                <div className="font-semibold text-gray-900">{data.report_title}</div>
                <p className="text-gray-700">{data.executive_summary}</p>
                <div className="text-xs font-semibold uppercase text-gray-500 pt-2">Next Steps</div>
                <p className="text-gray-800">{data.clinician_next_steps}</p>
              </div>
            )}

            {activeTool === 'brief' && (
              <div className="space-y-2 text-sm rounded-lg bg-white p-4 border border-gray-200">
                <p><strong>Snapshot:</strong> {data.patient_snapshot}</p>
                <p><strong>Reason for Visit:</strong> {data.reason_for_visit}</p>
                <div>
                  <strong>Suggested Focus Areas:</strong>
                  <ul className="mt-1 list-disc pl-5 space-y-1">
                    {(data.suggested_focus_areas || []).map((f, i) => <li key={i}>{f}</li>)}
                  </ul>
                </div>
              </div>
            )}

            {activeTool === 'lead' && (
              <div className="space-y-2 text-sm rounded-lg bg-white p-4 border border-gray-200">
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-primary-blue px-3 py-1 text-xs font-bold text-white">Score: {data.score}/10</span>
                  <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-semibold uppercase text-green-800">
                    Priority: {data.priority}
                  </span>
                </div>
                <p className="text-gray-800">{data.summary}</p>
                {data.match_reasons?.length > 0 && (
                  <ul className="list-disc pl-5 text-gray-700">
                    {data.match_reasons.map((r, i) => <li key={i}>{r}</li>)}
                  </ul>
                )}
              </div>
            )}

            {activeTool === 'messaging' && (
              <div className="space-y-3 text-sm">
                {data.thread_summary && (
                  <div className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-gray-500">Thread Summary</div>
                    <p className="mt-1 text-gray-800">{data.thread_summary}</p>
                  </div>
                )}
                {data.suggested_replies?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase text-primary-blue">Suggested Replies</div>
                    {data.suggested_replies.map((reply, i) => (
                      <div key={i} className="flex items-start justify-between gap-3 rounded-lg bg-white p-3 border border-gray-200">
                        <p className="text-gray-800">{reply}</p>
                        <button
                          type="button"
                          onClick={() => copyText(reply, `reply-${i}`)}
                          className="shrink-0 rounded border border-gray-200 px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-50"
                        >
                          {copiedKey === `reply-${i}` ? 'Copied' : 'Copy'}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
