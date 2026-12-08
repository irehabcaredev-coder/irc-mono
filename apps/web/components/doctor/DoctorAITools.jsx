'use client'

import { useState } from 'react'
import {
  Check,
  ClipboardList,
  Copy,
  Download,
  FileSearch,
  FileText,
  ListChecks,
  Loader2,
  MessageSquare,
  Stethoscope,
  TrendingUp,
  Upload,
  UserCheck,
  Users,
} from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import {
  assistMessaging,
  downloadProgressReportPdf,
  draftCarePlan,
  explainReport,
  extractFollowUps,
  generatePatientSummary,
  generatePreVisitBrief,
  generateProgressReportJson,
  generateSoapNotes,
  qualifyLead,
  triggerBlobDownload,
} from '@/lib/ircAiApi'

const TOOLS = [
  { id: 'soap', label: 'SOAP notes', icon: Stethoscope, desc: 'Turn rough consultation notes into structured SOAP sections.' },
  { id: 'summary', label: 'Patient summary', icon: ClipboardList, desc: 'Plain-language visit summary and home exercise plan.' },
  { id: 'followups', label: 'Follow-ups', icon: ListChecks, desc: 'Extract patient tasks, doctor actions, and next visit window.' },
  { id: 'careplan', label: 'Care plan & referral', icon: FileText, desc: 'Draft a therapy plan, hearing aid checklist, or ENT referral.' },
  { id: 'report', label: 'Explain report', icon: FileSearch, desc: 'Upload an audiogram or clinical PDF/image for a structured breakdown.' },
  { id: 'progress', label: 'Progress PDF', icon: TrendingUp, desc: 'Compile multi-session notes into a branded progress report PDF.' },
  { id: 'brief', label: 'Pre-visit brief', icon: Users, desc: 'Prepare a concise brief from patient history and intake notes.' },
  { id: 'lead', label: 'Qualify request', icon: UserCheck, desc: 'Assess fit, priority, and specialty match for a patient request.' },
  { id: 'reply', label: 'Reply assist', icon: MessageSquare, desc: 'Summarize a message thread and draft warm, clinical replies.' },
]

const fieldCls =
  'w-full min-h-[44px] rounded-control border border-line-input bg-surface px-3 py-2.5 text-[15px] text-ink hover:border-muted focus-visible:border-primary'
const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
const primaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const secondaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50'

function CopyButton({ text, label = 'Copy' }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch (_) {}
  }
  return (
    <button type="button" onClick={copy} className={secondaryBtn}>
      {copied ? <Check className="h-4 w-4 text-success-text" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
      {copied ? 'Copied' : label}
    </button>
  )
}

function DraftNotice() {
  return (
    <p className="mt-4 text-[12px] leading-[1.5] text-muted">
      AI-generated draft. Review and edit every clinical detail before saving or sharing with a patient.
    </p>
  )
}

function ErrorBanner({ message }) {
  if (!message) return null
  return (
    <p role="alert" className="mt-4 rounded-control bg-error-light px-3.5 py-2.5 text-[14px] text-error">
      {message}
    </p>
  )
}

function splitList(text) {
  return text
    .split(/\n|,/)
    .map((s) => s.trim())
    .filter(Boolean)
}

export default function DoctorAITools({ initialTool = 'soap' }) {
  const doctorAuth = useDoctorStore((s) => s.doctorAuth)
  const doctorProfile = useDoctorStore((s) => s.doctorProfile)
  const doctorName = doctorProfile?.basic?.name || 'Doctor'
  const doctorSpecialty = doctorProfile?.professional?.specialty || 'Audiology & Speech Therapy'

  const validInitial = TOOLS.some((t) => t.id === initialTool) ? initialTool : 'soap'
  const [activeTool, setActiveTool] = useState(validInitial)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // Shared clinical notes state
  const [patientName, setPatientName] = useState('')
  const [patientAge, setPatientAge] = useState('')
  const [patientLanguage, setPatientLanguage] = useState('English')
  const [rawNotes, setRawNotes] = useState('')
  const [soapResult, setSoapResult] = useState(null)

  const [summaryNotes, setSummaryNotes] = useState('')
  const [summaryResult, setSummaryResult] = useState(null)

  const [followUpNotes, setFollowUpNotes] = useState('')
  const [followUpResult, setFollowUpResult] = useState(null)

  const [carePlanType, setCarePlanType] = useState('therapy_plan')
  const [carePlanWeeks, setCarePlanWeeks] = useState('8')
  const [carePlanNotes, setCarePlanNotes] = useState('')
  const [carePlanResult, setCarePlanResult] = useState(null)

  // Report explainer
  const [reportAudience, setReportAudience] = useState('both')
  const [reportText, setReportText] = useState('')
  const [reportFile, setReportFile] = useState(null)
  const [reportResult, setReportResult] = useState(null)

  // Progress report PDF
  const [progressPatient, setProgressPatient] = useState('')
  const [progressAge, setProgressAge] = useState('')
  const [progressPeriod, setProgressPeriod] = useState('')
  const [progressGoals, setProgressGoals] = useState('')
  const [progressSessions, setProgressSessions] = useState([
    { session_date: new Date().toISOString().slice(0, 10), summary: '' },
  ])
  const [progressPreview, setProgressPreview] = useState(null)
  const [pdfDownloading, setPdfDownloading] = useState(false)

  // Pre-visit brief
  const [briefIssues, setBriefIssues] = useState('')
  const [briefRequestNote, setBriefRequestNote] = useState('')
  const [briefPriorSummary, setBriefPriorSummary] = useState('')
  const [briefResult, setBriefResult] = useState(null)

  // Lead qualification
  const [leadIssues, setLeadIssues] = useState('')
  const [leadNote, setLeadNote] = useState('')
  const [leadCity, setLeadCity] = useState('')
  const [leadResult, setLeadResult] = useState(null)

  // Messaging assist
  const [replyTone, setReplyTone] = useState('warm')
  const [threadText, setThreadText] = useState('')
  const [replyResult, setReplyResult] = useState(null)

  const currentTool = TOOLS.find((t) => t.id === activeTool) || TOOLS[0]

  const switchTool = (id) => {
    setActiveTool(id)
    setError('')
  }

  const runAction = async (fn) => {
    setLoading(true)
    setError('')
    try {
      await fn()
    } catch (err) {
      setError(err?.message || 'Could not complete the AI request. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const patientCtx = () => ({
    name: patientName.trim() || null,
    age: patientAge ? Number(patientAge) : null,
    preferred_language: patientLanguage || 'English',
  })

  // --- Handlers ---

  const handleSoap = (e) => {
    e.preventDefault()
    if (rawNotes.trim().length < 5) return setError('Enter at least a few words of consultation notes.')
    runAction(async () => {
      const res = await generateSoapNotes({
        raw_notes: rawNotes.trim(),
        specialty: doctorSpecialty,
        patient: patientCtx(),
      })
      setSoapResult(res?.data || res)
    })
  }

  const handleSummary = (e) => {
    e.preventDefault()
    if (summaryNotes.trim().length < 5) return setError('Enter clinical notes to summarize for the patient.')
    runAction(async () => {
      const res = await generatePatientSummary({
        clinical_notes: summaryNotes.trim(),
        patient: patientCtx(),
        specialty: doctorSpecialty,
        doctor_name: doctorName,
      })
      setSummaryResult(res?.data || res)
    })
  }

  const handleFollowUps = (e) => {
    e.preventDefault()
    if (followUpNotes.trim().length < 5) return setError('Enter clinical notes to extract follow-ups.')
    runAction(async () => {
      const res = await extractFollowUps({
        clinical_notes: followUpNotes.trim(),
      })
      setFollowUpResult(res?.data || res)
    })
  }

  const handleCarePlan = (e) => {
    e.preventDefault()
    if (carePlanNotes.trim().length < 5) return setError('Enter clinical findings to draft the document.')
    runAction(async () => {
      const res = await draftCarePlan({
        doc_type: carePlanType,
        clinical_notes: carePlanNotes.trim(),
        patient: patientCtx(),
        doctor_name: doctorName,
        duration_weeks: carePlanWeeks ? Number(carePlanWeeks) : null,
      })
      setCarePlanResult(res?.data || res)
    })
  }

  const handleReportExplain = (e) => {
    e.preventDefault()
    if (!reportFile && !reportText.trim()) {
      return setError('Upload a PDF or image, or paste report text to explain.')
    }
    runAction(async () => {
      const form = new FormData()
      form.append('audience', reportAudience)
      form.append('preferred_language', patientLanguage || 'English')
      if (patientAge) form.append('patient_age', String(patientAge))
      if (reportText.trim()) form.append('report_text', reportText.trim())
      if (reportFile) form.append('file', reportFile)
      const res = await explainReport(form, { asPatient: false })
      setReportResult(res?.data || res)
    })
  }

  const buildProgressPayload = () => {
    const validSessions = progressSessions
      .filter((s) => s.summary.trim().length >= 3)
      .map((s) => ({
        session_date: s.session_date || new Date().toISOString().slice(0, 10),
        summary: s.summary.trim(),
        milestones: [],
        goals_addressed: [],
      }))
    return {
      patient_name: progressPatient.trim() || patientName.trim() || 'Patient',
      patient_age: progressAge ? Number(progressAge) : null,
      doctor_name: doctorName,
      specialty: doctorSpecialty,
      reporting_period: progressPeriod.trim() || null,
      sessions: validSessions,
      overall_goals: splitList(progressGoals),
    }
  }

  const handleProgressPreview = (e) => {
    e.preventDefault()
    const payload = buildProgressPayload()
    if (payload.sessions.length === 0) return setError('Add at least one session summary to generate a progress report.')
    runAction(async () => {
      const res = await generateProgressReportJson(payload)
      setProgressPreview(res?.data || res)
    })
  }

  const handleProgressPdf = async () => {
    const payload = buildProgressPayload()
    if (payload.sessions.length === 0) return setError('Add at least one session summary before downloading PDF.')
    setPdfDownloading(true)
    setError('')
    try {
      const { blob, filename } = await downloadProgressReportPdf(payload)
      triggerBlobDownload(blob, filename)
    } catch (err) {
      setError(err?.message || 'Could not download the PDF report.')
    } finally {
      setPdfDownloading(false)
    }
  }

  const handlePreVisitBrief = (e) => {
    e.preventDefault()
    if (!briefIssues.trim() && !briefRequestNote.trim() && !briefPriorSummary.trim()) {
      return setError('Add patient concerns, intake note, or prior session notes.')
    }
    runAction(async () => {
      const res = await generatePreVisitBrief({
        patient_name: patientName.trim() || null,
        patient_age: patientAge ? Number(patientAge) : null,
        patient_issues: splitList(briefIssues),
        appointment_request_note: briefRequestNote.trim() || null,
        prior_session_summaries: briefPriorSummary.trim() ? [briefPriorSummary.trim()] : [],
      })
      setBriefResult(res?.data || res)
    })
  }

  const handleLeadQualify = (e) => {
    e.preventDefault()
    if (!leadIssues.trim() && !leadNote.trim()) {
      return setError('Enter the patient concerns or appointment request note.')
    }
    runAction(async () => {
      const res = await qualifyLead({
        doctor: {
          id: doctorAuth?.doctorId || 'current-doctor',
          name: doctorName,
          specialty: doctorSpecialty,
          languages: doctorProfile?.basic?.languages || ['English'],
          city: doctorProfile?.practice?.city || null,
          years_of_experience: doctorProfile?.professional?.yearsOfExperience || null,
        },
        patient_age: patientAge ? Number(patientAge) : null,
        patient_city: leadCity.trim() || null,
        patient_language: patientLanguage || 'English',
        patient_issues: splitList(leadIssues),
        appointment_request_note: leadNote.trim() || null,
      })
      setLeadResult(res?.data || res)
    })
  }

  const handleReplyAssist = (e) => {
    e.preventDefault()
    const lines = threadText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean)
    if (lines.length === 0) return setError('Paste at least one patient message.')
    const messages = lines.map((line) => {
      const doctorPrefix = /^(doctor|dr\.?)\s*:/i
      const patientPrefix = /^patient\s*:/i
      if (doctorPrefix.test(line)) {
        return { sender: 'doctor', content: line.replace(doctorPrefix, '').trim() || line }
      }
      return { sender: 'patient', content: line.replace(patientPrefix, '').trim() || line }
    })
    runAction(async () => {
      const res = await assistMessaging({
        mode: 'both',
        messages,
        doctor_name: doctorName,
        patient_name: patientName.trim() || null,
        tone: replyTone,
      })
      setReplyResult(res?.data || res)
    })
  }

  const updateSession = (index, key, val) => {
    setProgressSessions((prev) => prev.map((s, i) => (i === index ? { ...s, [key]: val } : s)))
  }

  return (
    <div className="mx-auto max-w-[980px] pb-24 pt-4 lg:pb-12">
      <div className="grid gap-6 lg:grid-cols-[240px_minmax(0,1fr)] lg:items-start">
        {/* Tool selector */}
        <nav aria-label="Clinical AI tools" className="rounded-card border border-line bg-surface p-2">
          <ul className="flex gap-1 overflow-x-auto lg:flex-col">
            {TOOLS.map((tool) => {
              const Icon = tool.icon
              const active = activeTool === tool.id
              return (
                <li key={tool.id} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => switchTool(tool.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-left text-[14px] font-semibold transition-colors ${
                      active ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="whitespace-nowrap">{tool.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        {/* Active tool workspace */}
        <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-[20px] font-bold leading-[1.25] text-ink">{currentTool.label}</h2>
          <p className="mt-1 text-[14px] text-body">{currentTool.desc}</p>

          {/* Optional patient context row for tools that use it */}
          {['soap', 'summary', 'careplan', 'report', 'brief', 'lead', 'reply'].includes(activeTool) && (
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="ai-pt-name" className={labelCls}>Patient name (optional)</label>
                <input id="ai-pt-name" type="text" value={patientName} onChange={(e) => setPatientName(e.target.value)} placeholder="e.g. Aarav" className={fieldCls} />
              </div>
              <div>
                <label htmlFor="ai-pt-age" className={labelCls}>Age (optional)</label>
                <input id="ai-pt-age" type="number" min="0" max="120" value={patientAge} onChange={(e) => setPatientAge(e.target.value)} placeholder="e.g. 6" className={fieldCls} />
              </div>
              <div>
                <label htmlFor="ai-pt-lang" className={labelCls}>Language</label>
                <select id="ai-pt-lang" value={patientLanguage} onChange={(e) => setPatientLanguage(e.target.value)} className={fieldCls}>
                  {['English', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
          )}

          {/* 1. SOAP notes */}
          {activeTool === 'soap' && (
            <form onSubmit={handleSoap} className="mt-5">
              <label htmlFor="soap-notes" className={labelCls}>Rough consultation notes</label>
              <textarea
                id="soap-notes"
                rows={5}
                value={rawNotes}
                onChange={(e) => setRawNotes(e.target.value)}
                placeholder="Paste brief bullets from the call: chief complaint, observations, therapy tasks, next steps..."
                className={`${fieldCls} resize-y`}
              />
              <div className="mt-4 flex flex-wrap gap-2">
                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Drafting SOAP note...' : 'Draft SOAP note'}
                </button>
              </div>
              <ErrorBanner message={error} />
              {soapResult && (
                <div className="mt-6 rounded-control border border-line bg-subtle p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">Draft SOAP note</h3>
                    <CopyButton text={soapResult.draft_markdown || `${soapResult.subjective}\n\n${soapResult.objective}\n\n${soapResult.assessment}\n\n${soapResult.plan}`} />
                  </div>
                  <dl className="mt-3 space-y-3 text-[14px]">
                    {[
                      ['Chief complaint', soapResult.chief_complaint],
                      ['Subjective', soapResult.subjective],
                      ['Objective', soapResult.objective],
                      ['Assessment', soapResult.assessment],
                      ['Plan', soapResult.plan],
                    ].map(([k, v]) => (
                      <div key={k}>
                        <dt className="text-[12px] font-semibold uppercase tracking-wide text-muted">{k}</dt>
                        <dd className="mt-0.5 whitespace-pre-wrap text-body">{v}</dd>
                      </div>
                    ))}
                  </dl>
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 2. Patient summary */}
          {activeTool === 'summary' && (
            <form onSubmit={handleSummary} className="mt-5">
              <label htmlFor="summary-notes" className={labelCls}>Clinical notes to translate for the patient</label>
              <textarea
                id="summary-notes"
                rows={5}
                value={summaryNotes}
                onChange={(e) => setSummaryNotes(e.target.value)}
                placeholder="Paste your clinical summary or advised exercises..."
                className={`${fieldCls} resize-y`}
              />
              <div className="mt-4">
                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Creating summary...' : 'Generate patient summary'}
                </button>
              </div>
              <ErrorBanner message={error} />
              {summaryResult && (
                <div className="mt-6 space-y-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">Patient-friendly summary</h3>
                    <CopyButton
                      text={[
                        summaryResult.greeting,
                        summaryResult.visit_summary,
                        ...(summaryResult.home_exercises || []).map((ex) => `${ex.title} (${ex.frequency}): ${ex.instructions}`),
                      ].filter(Boolean).join('\n\n')}
                    />
                  </div>
                  <p className="text-body">{summaryResult.greeting}</p>
                  <p className="whitespace-pre-wrap text-body">{summaryResult.visit_summary}</p>
                  {summaryResult.key_takeaways?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Key takeaways</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {summaryResult.key_takeaways.map((item, i) => <li key={i}>{item}</li>)}
                      </ul>
                    </div>
                  )}
                  {summaryResult.home_exercises?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Home exercises</h4>
                      <div className="mt-2 space-y-2">
                        {summaryResult.home_exercises.map((ex, i) => (
                          <div key={i} className="rounded-control border border-line bg-surface p-3">
                            <p className="font-semibold text-ink">{ex.title} · <span className="font-normal text-muted">{ex.frequency}</span></p>
                            <p className="mt-1 text-body">{ex.instructions}</p>
                            {ex.tips && <p className="mt-1 text-[13px] text-muted">Tip: {ex.tips}</p>}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 3. Follow-ups */}
          {activeTool === 'followups' && (
            <form onSubmit={handleFollowUps} className="mt-5">
              <label htmlFor="fu-notes" className={labelCls}>Session notes</label>
              <textarea
                id="fu-notes"
                rows={5}
                value={followUpNotes}
                onChange={(e) => setFollowUpNotes(e.target.value)}
                placeholder="Paste consultation notes to extract action items and follow-up timing..."
                className={`${fieldCls} resize-y`}
              />
              <div className="mt-4">
                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Extracting...' : 'Extract follow-ups'}
                </button>
              </div>
              <ErrorBanner message={error} />
              {followUpResult && (
                <div className="mt-6 space-y-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  {(followUpResult.follow_up_recommended_in_days || followUpResult.suggested_date) && (
                    <p className="font-semibold text-ink">
                      Recommended follow-up: {followUpResult.follow_up_recommended_in_days ? `in ${followUpResult.follow_up_recommended_in_days} days` : ''}{' '}
                      {followUpResult.suggested_date ? `(${followUpResult.suggested_date})` : ''}
                    </p>
                  )}
                  {followUpResult.patient_tasks?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Patient tasks</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {followUpResult.patient_tasks.map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                    </div>
                  )}
                  {followUpResult.doctor_tasks?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Clinician tasks</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {followUpResult.doctor_tasks.map((t, i) => <li key={i}>{t}</li>)}
                      </ul>
                    </div>
                  )}
                  {followUpResult.requested_documents?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Documents to request</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {followUpResult.requested_documents.map((d, i) => <li key={i}>{d}</li>)}
                      </ul>
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 4. Care plan & referral */}
          {activeTool === 'careplan' && (
            <form onSubmit={handleCarePlan} className="mt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="cp-type" className={labelCls}>Document type</label>
                  <select id="cp-type" value={carePlanType} onChange={(e) => setCarePlanType(e.target.value)} className={fieldCls}>
                    <option value="therapy_plan">Therapy care plan</option>
                    <option value="hearing_aid_checklist">Hearing aid trial checklist</option>
                    <option value="ent_referral">ENT / specialist referral letter</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cp-weeks" className={labelCls}>Duration in weeks (optional)</label>
                  <input id="cp-weeks" type="number" min="1" max="52" value={carePlanWeeks} onChange={(e) => setCarePlanWeeks(e.target.value)} className={fieldCls} />
                </div>
              </div>
              <div className="mt-4">
                <label htmlFor="cp-notes" className={labelCls}>Clinical findings and goals</label>
                <textarea
                  id="cp-notes"
                  rows={5}
                  value={carePlanNotes}
                  onChange={(e) => setCarePlanNotes(e.target.value)}
                  placeholder="Enter assessment findings, therapy frequency, or reason for referral..."
                  className={`${fieldCls} resize-y`}
                />
              </div>
              <div className="mt-4">
                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Drafting document...' : 'Draft document'}
                </button>
              </div>
              <ErrorBanner message={error} />
              {carePlanResult && (
                <div className="mt-6 space-y-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-[15px] font-semibold text-ink">{carePlanResult.title}</h3>
                    <CopyButton text={carePlanResult.draft_markdown || carePlanResult.summary} />
                  </div>
                  <p className="text-body">{carePlanResult.summary}</p>
                  {carePlanResult.sections?.map((sec, i) => (
                    <div key={i}>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">{sec.heading}</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {(sec.items || []).map((it, j) => <li key={j}>{it}</li>)}
                      </ul>
                    </div>
                  ))}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 5. Report explainer */}
          {activeTool === 'report' && (
            <form onSubmit={handleReportExplain} className="mt-5">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="rep-aud" className={labelCls}>Explanation audience</label>
                  <select id="rep-aud" value={reportAudience} onChange={(e) => setReportAudience(e.target.value)} className={fieldCls}>
                    <option value="both">Both clinician digest & patient explanation</option>
                    <option value="doctor">Clinician digest only</option>
                    <option value="patient">Patient explanation only</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="rep-file" className={labelCls}>Upload audiogram or report (PDF / JPG / PNG)</label>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-line-input bg-surface px-3 text-[14px] text-ink hover:bg-subtle">
                    <Upload className="h-4 w-4 text-muted" aria-hidden="true" />
                    <span className="truncate">{reportFile ? reportFile.name : 'Choose a file'}</span>
                    <input
                      id="rep-file"
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>
              <div className="mt-4">
                <label htmlFor="rep-text" className={labelCls}>Or paste report findings</label>
                <textarea
                  id="rep-text"
                  rows={4}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder="e.g. Right ear PTA 48 dB HL, Left ear PTA 32 dB HL, bilateral Type A tympanogram..."
                  className={`${fieldCls} resize-y`}
                />
              </div>
              <div className="mt-4">
                <button type="submit" disabled={loading} className={primaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  {loading ? 'Analyzing report...' : 'Explain report'}
                </button>
              </div>
              <ErrorBanner message={error} />
              {reportResult && (
                <div className="mt-6 space-y-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{reportResult.document_type}</p>
                  {reportResult.extracted_findings?.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {reportResult.extracted_findings.map((f, i) => (
                        <div key={i} className="rounded-control border border-line bg-surface p-3">
                          <p className="text-[12px] font-semibold text-muted">{f.label}</p>
                          <p className="text-[15px] font-semibold text-ink">{f.value}</p>
                          {f.interpretation && <p className="mt-0.5 text-[13px] text-body">{f.interpretation}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {reportResult.doctor_digest && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Clinician digest</h4>
                      <p className="mt-1 whitespace-pre-wrap text-body">{reportResult.doctor_digest}</p>
                    </div>
                  )}
                  {reportResult.patient_explanation && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Patient explanation</h4>
                      <p className="mt-1 whitespace-pre-wrap text-body">{reportResult.patient_explanation}</p>
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 6. Progress report PDF */}
          {activeTool === 'progress' && (
            <form onSubmit={handleProgressPreview} className="mt-5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <label htmlFor="pr-name" className={labelCls}>Patient name</label>
                  <input id="pr-name" type="text" value={progressPatient} onChange={(e) => setProgressPatient(e.target.value)} placeholder="e.g. Rohan Verma" className={fieldCls} />
                </div>
                <div>
                  <label htmlFor="pr-age" className={labelCls}>Age (optional)</label>
                  <input id="pr-age" type="number" min="0" max="120" value={progressAge} onChange={(e) => setProgressAge(e.target.value)} className={fieldCls} />
                </div>
                <div>
                  <label htmlFor="pr-period" className={labelCls}>Reporting period</label>
                  <input id="pr-period" type="text" value={progressPeriod} onChange={(e) => setProgressPeriod(e.target.value)} placeholder="e.g. Oct – Dec 2026" className={fieldCls} />
                </div>
              </div>

              <div className="mt-4">
                <label htmlFor="pr-goals" className={labelCls}>Overall therapy goals (comma or newline separated)</label>
                <input id="pr-goals" type="text" value={progressGoals} onChange={(e) => setProgressGoals(e.target.value)} placeholder="e.g. 2-word phrases, /s/ articulation" className={fieldCls} />
              </div>

              <div className="mt-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className={labelCls}>Sessions</span>
                  <button
                    type="button"
                    onClick={() => setProgressSessions((s) => [...s, { session_date: new Date().toISOString().slice(0, 10), summary: '' }])}
                    className="text-[13px] font-semibold text-primary hover:text-primary-hover"
                  >
                    + Add session
                  </button>
                </div>
                {progressSessions.map((session, idx) => (
                  <div key={idx} className="rounded-control border border-line bg-subtle p-3">
                    <div className="flex items-center justify-between gap-2">
                      <input
                        type="date"
                        value={session.session_date}
                        onChange={(e) => updateSession(idx, 'session_date', e.target.value)}
                        aria-label={`Session ${idx + 1} date`}
                        className="min-h-[40px] rounded-control border border-line-input bg-surface px-2.5 text-[14px] text-ink"
                      />
                      {progressSessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setProgressSessions((s) => s.filter((_, i) => i !== idx))}
                          className="text-[13px] font-semibold text-error hover:underline"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <textarea
                      rows={2}
                      value={session.summary}
                      onChange={(e) => updateSession(idx, 'summary', e.target.value)}
                      placeholder={`Session ${idx + 1} summary and milestones...`}
                      className={`${fieldCls} mt-2 resize-y`}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                <button type="button" onClick={handleProgressPdf} disabled={pdfDownloading || loading} className={primaryBtn}>
                  {pdfDownloading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                  {pdfDownloading ? 'Building PDF...' : 'Download progress PDF'}
                </button>
                <button type="submit" disabled={loading || pdfDownloading} className={secondaryBtn}>
                  {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                  Preview report text
                </button>
              </div>
              <ErrorBanner message={error} />
              {progressPreview && (
                <div className="mt-6 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <h3 className="text-[15px] font-semibold text-ink">{progressPreview.report_title}</h3>
                  <p className="text-body">{progressPreview.executive_summary}</p>
                  {progressPreview.goal_progress?.length > 0 && (
                    <div className="space-y-2">
                      {progressPreview.goal_progress.map((gp, i) => (
                        <div key={i} className="rounded-control border border-line bg-surface p-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-ink">{gp.goal}</span>
                            <span className="rounded-sm bg-primary-light px-2 py-0.5 text-[12px] font-semibold text-primary">{gp.status.replace(/_/g, ' ')}</span>
                          </div>
                          <p className="mt-1 text-body">{gp.notes}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 7. Pre-visit brief */}
          {activeTool === 'brief' && (
            <form onSubmit={handlePreVisitBrief} className="mt-5 space-y-4">
              <div>
                <label htmlFor="br-issues" className={labelCls}>Patient concerns (comma separated)</label>
                <input id="br-issues" type="text" value={briefIssues} onChange={(e) => setBriefIssues(e.target.value)} placeholder="e.g. tinnitus, speech clarity in noise" className={fieldCls} />
              </div>
              <div>
                <label htmlFor="br-note" className={labelCls}>Appointment request note</label>
                <textarea id="br-note" rows={3} value={briefRequestNote} onChange={(e) => setBriefRequestNote(e.target.value)} placeholder="What the patient wrote when requesting the visit..." className={`${fieldCls} resize-y`} />
              </div>
              <div>
                <label htmlFor="br-prior" className={labelCls}>Prior session summary (optional)</label>
                <textarea id="br-prior" rows={3} value={briefPriorSummary} onChange={(e) => setBriefPriorSummary(e.target.value)} placeholder="Summary from the previous visit..." className={`${fieldCls} resize-y`} />
              </div>
              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Preparing brief...' : 'Generate pre-visit brief'}
              </button>
              <ErrorBanner message={error} />
              {briefResult && (
                <div className="mt-6 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <p className="font-semibold text-ink">{briefResult.patient_snapshot}</p>
                  <p className="text-body"><span className="font-semibold text-ink">Reason for visit: </span>{briefResult.reason_for_visit}</p>
                  {briefResult.suggested_focus_areas?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Suggested focus areas</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {briefResult.suggested_focus_areas.map((f, i) => <li key={i}>{f}</li>)}
                      </ul>
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}

          {/* 8. Lead qualification */}
          {activeTool === 'lead' && (
            <form onSubmit={handleLeadQualify} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="ld-issues" className={labelCls}>Patient concerns</label>
                  <input id="ld-issues" type="text" value={leadIssues} onChange={(e) => setLeadIssues(e.target.value)} placeholder="e.g. child speech delay, stuttering" className={fieldCls} />
                </div>
                <div>
                  <label htmlFor="ld-city" className={labelCls}>Patient city (optional)</label>
                  <input id="ld-city" type="text" value={leadCity} onChange={(e) => setLeadCity(e.target.value)} placeholder="e.g. Bengaluru" className={fieldCls} />
                </div>
              </div>
              <div>
                <label htmlFor="ld-note" className={labelCls}>Patient request message</label>
                <textarea id="ld-note" rows={4} value={leadNote} onChange={(e) => setLeadNote(e.target.value)} placeholder="Paste the patient's appointment request note..." className={`${fieldCls} resize-y`} />
              </div>
              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Evaluating fit...' : 'Qualify request'}
              </button>
              <ErrorBanner message={error} />
              {leadResult && (
                <div className="mt-6 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-sm bg-primary-light px-2.5 py-0.5 text-[13px] font-semibold text-primary">
                      Match score: {leadResult.score}/10
                    </span>
                    <span className="rounded-sm bg-surface border border-line px-2.5 py-0.5 text-[13px] font-semibold text-ink">
                      Priority: {leadResult.priority}
                    </span>
                  </div>
                  <p className="text-body">{leadResult.summary}</p>
                  {leadResult.match_reasons?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Why it fits</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {leadResult.match_reasons.map((r, i) => <li key={i}>{r}</li>)}
                      </ul>
                    </div>
                  )}
                  {leadResult.gaps?.length > 0 && (
                    <div>
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Missing details to confirm</h4>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {leadResult.gaps.map((g, i) => <li key={i}>{g}</li>)}
                      </ul>
                    </div>
                  )}
                </div>
              )}
            </form>
          )}

          {/* 9. Reply assist */}
          {activeTool === 'reply' && (
            <form onSubmit={handleReplyAssist} className="mt-5 space-y-4">
              <div>
                <label htmlFor="rep-tone" className={labelCls}>Reply tone</label>
                <select id="rep-tone" value={replyTone} onChange={(e) => setReplyTone(e.target.value)} className={fieldCls}>
                  <option value="warm">Warm and reassuring</option>
                  <option value="concise">Short and direct</option>
                  <option value="clinical">Structured and clinical</option>
                </select>
              </div>
              <div>
                <label htmlFor="rep-thread" className={labelCls}>Patient message or thread (one message per line)</label>
                <textarea
                  id="rep-thread"
                  rows={5}
                  value={threadText}
                  onChange={(e) => setThreadText(e.target.value)}
                  placeholder="Patient: My son refuses the lip exercises at home. Should we pause until Tuesday?"
                  className={`${fieldCls} resize-y`}
                />
              </div>
              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Drafting replies...' : 'Suggest replies'}
              </button>
              <ErrorBanner message={error} />
              {replyResult && (
                <div className="mt-6 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  {replyResult.thread_summary && <p className="text-body"><span className="font-semibold text-ink">Summary: </span>{replyResult.thread_summary}</p>}
                  {replyResult.suggested_replies?.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Suggested replies</h4>
                      {replyResult.suggested_replies.map((reply, i) => (
                        <div key={i} className="flex flex-col gap-2 rounded-control border border-line bg-surface p-3 sm:flex-row sm:items-start sm:justify-between">
                          <p className="text-body">{reply}</p>
                          <CopyButton text={reply} />
                        </div>
                      ))}
                    </div>
                  )}
                  <DraftNotice />
                </div>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
