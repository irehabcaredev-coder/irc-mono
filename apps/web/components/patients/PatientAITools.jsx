'use client'

import { useState } from 'react'
import {
  AlertCircle,
  ClipboardCheck,
  Compass,
  FileSearch,
  HeartHandshake,
  Loader2,
  Send,
  Upload,
} from 'lucide-react'
import { usePatientStore } from '@/store/usePatientStore'
import { concernFromAi, concernLabel } from '@/lib/patientConcerns.mjs'
import { specialtyName } from '@/lib/doctorOptions'
import {
  askPracticeAssistant,
  evaluateScreening,
  explainReport,
  runGuidedIntake,
} from '@/lib/ircAiApi'

const TOOLS = [
  { id: 'intake', label: 'Find right specialist', icon: Compass, desc: 'Describe your concern and get matched to the right type of specialist.' },
  { id: 'report', label: 'Explain my report', icon: FileSearch, desc: 'Upload an audiogram or report to understand it in plain words.' },
  { id: 'practice', label: 'Home practice helper', icon: HeartHandshake, desc: 'Ask questions about the exercises or advice your specialist gave you.' },
  { id: 'screening', label: 'Quick self-check', icon: ClipboardCheck, desc: 'Answer a few short questions to see which specialist fits best.' },
]

const SCREENING_TRACKS = {
  adult_hearing: {
    label: 'Adult hearing check',
    questions: [
      { id: 'h1', text: 'Do you often ask people to repeat themselves in noisy places?' },
      { id: 'h2', text: 'Do you turn the TV or phone volume higher than others prefer?' },
      { id: 'h3', text: 'Do you hear ringing, buzzing, or hissing in one or both ears?' },
      { id: 'h4', text: 'Is it harder to follow phone calls or group conversations?' },
    ],
  },
  child_speech: {
    label: "Child's speech & language",
    questions: [
      { id: 'c1', text: 'Does the child have fewer words than expected for their age?' },
      { id: 'c2', text: 'Do people outside the family find it hard to understand them?' },
      { id: 'c3', text: 'Do they repeat sounds, pause, or get stuck when speaking?' },
      { id: 'c4', text: 'Do they sometimes not respond when called by name?' },
    ],
  },
  adult_speech: {
    label: 'Adult speech & voice',
    questions: [
      { id: 'a1', text: 'Has your voice sounded hoarse, strained, or tired for over two weeks?' },
      { id: 'a2', text: 'Do you experience stuttering or blocks during conversation?' },
      { id: 'a3', text: 'Have you noticed slurred speech or difficulty finding words?' },
      { id: 'a4', text: 'Do you cough or feel discomfort when swallowing food or liquids?' },
    ],
  },
}

const fieldCls =
  'w-full min-h-[44px] rounded-control border border-line-input bg-surface px-3 py-2.5 text-[15px] text-ink hover:border-muted focus-visible:border-primary'
const labelCls = 'mb-1.5 block text-[13px] font-medium text-ink'
const primaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed disabled:cursor-not-allowed disabled:bg-disabled-bg disabled:text-disabled-text'
const secondaryBtn =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50'

/**
 * The patient's AI tools. `initialTool` is the one that opens; `prefillPractice` ({ plan, doctorName }) fills the home practice
 * helper from an appointment. Both are read once: the page gives the component a new `key` to open it afresh.
 */
export default function PatientAITools({ initialTool = 'intake', prefillPractice = null }) {
  const patientProfile = usePatientStore((s) => s.patientProfile)
  const setSelectedConcern = usePatientStore((s) => s.setSelectedConcern)
  const setSelectedLanguage = usePatientStore((s) => s.setSelectedLanguage)
  const setSelectedCity = usePatientStore((s) => s.setSelectedCity)
  const setActiveTab = usePatientStore((s) => s.setActiveTab)

  const [activeTool, setActiveTool] = useState(TOOLS.some((t) => t.id === initialTool) ? initialTool : 'intake')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  // 1. Guided intake
  const [intakeInput, setIntakeInput] = useState('')
  const [intakeMessages, setIntakeMessages] = useState([])
  const [intakeResult, setIntakeResult] = useState(null)

  // 2. Report explainer
  const [reportFile, setReportFile] = useState(null)
  const [reportText, setReportText] = useState('')
  const [reportLanguage, setReportLanguage] = useState('English')
  const [reportResult, setReportResult] = useState(null)

  // 3. Home practice assistant
  const [carePlanText, setCarePlanText] = useState(prefillPractice?.plan || '')
  const [doctorName, setDoctorName] = useState(prefillPractice?.doctorName || '')
  const [practiceQuestion, setPracticeQuestion] = useState('')
  const [practiceHistory, setPracticeHistory] = useState([])
  const [practiceAnswer, setPracticeAnswer] = useState(null)

  // 4. Quick self-check
  const [track, setTrack] = useState('adult_hearing')
  const [subjectAge, setSubjectAge] = useState('')
  const [answers, setAnswers] = useState({})
  const [screeningNotes, setScreeningNotes] = useState('')
  const [screeningResult, setScreeningResult] = useState(null)

  const currentTool = TOOLS.find((t) => t.id === activeTool) || TOOLS[0]

  const switchTool = (id) => {
    setActiveTool(id)
    setError('')
  }

  const applyFiltersAndFindDoctors = (concern, language, city) => {
    setSelectedConcern(concernFromAi(concern))
    if (language) setSelectedLanguage(language)
    if (city) setSelectedCity(city)
    setActiveTab('FIND_SPECIALIST')
  }

  // --- Handlers ---

  const handleIntakeSubmit = async (e) => {
    e.preventDefault()
    const trimmed = intakeInput.trim()
    if (!trimmed) return
    const nextTurns = [...intakeMessages, { role: 'user', content: trimmed }]
    setIntakeMessages(nextTurns)
    setIntakeInput('')
    setLoading(true)
    setError('')
    try {
      const res = await runGuidedIntake({
        messages: nextTurns,
        patient_city: patientProfile?.city || null,
        patient_language: 'English',
      })
      const d = res?.data || res
      setIntakeResult(d)
      if (d?.reply) {
        setIntakeMessages([...nextTurns, { role: 'assistant', content: d.reply }])
      }
    } catch (err) {
      setError(err?.message || 'Could not process your request right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleReportSubmit = async (e) => {
    e.preventDefault()
    if (!reportFile && !reportText.trim()) {
      return setError('Upload an audiogram or report file, or paste text from your report.')
    }
    setLoading(true)
    setError('')
    try {
      const form = new FormData()
      form.append('audience', 'patient')
      form.append('preferred_language', reportLanguage)
      if (reportText.trim()) form.append('report_text', reportText.trim())
      if (reportFile) form.append('file', reportFile)
      const res = await explainReport(form, { asPatient: true })
      setReportResult(res?.data || res)
    } catch (err) {
      setError(err?.message || 'Could not explain this report right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handlePracticeSubmit = async (e) => {
    e.preventDefault()
    if (carePlanText.trim().length < 5) {
      return setError("Paste your specialist's summary or advised exercises first so answers stay grounded to your plan.")
    }
    if (practiceQuestion.trim().length < 2) {
      return setError('Type a question about your home practice.')
    }
    setLoading(true)
    setError('')
    try {
      const q = practiceQuestion.trim()
      const res = await askPracticeAssistant({
        question: q,
        approved_care_plan: carePlanText.trim(),
        history: practiceHistory,
        doctor_name: doctorName.trim() || null,
      })
      const d = res?.data || res
      setPracticeAnswer(d)
      setPracticeHistory((prev) => [...prev, { role: 'user', content: q }, { role: 'assistant', content: d.answer }].slice(-12))
      setPracticeQuestion('')
    } catch (err) {
      setError(err?.message || 'Could not answer right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const handleScreeningSubmit = async (e) => {
    e.preventDefault()
    const questions = SCREENING_TRACKS[track].questions
    const answered = questions.map((q) => ({
      question_id: q.id,
      question: q.text,
      answer: answers[q.id] || 'Not sure',
    }))
    setLoading(true)
    setError('')
    try {
      const res = await evaluateScreening({
        track,
        subject_age: subjectAge ? Number(subjectAge) : null,
        answers: answered,
        additional_notes: screeningNotes.trim() || null,
      })
      setScreeningResult(res?.data || res)
    } catch (err) {
      setError(err?.message || 'Could not finish the check right now. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mx-auto max-w-[920px] px-4 pb-16 pt-4 sm:px-6 lg:px-8">
      <div className="grid gap-6 grid-cols-1 lg:grid-cols-[230px_minmax(0,1fr)] lg:items-start">
        <nav aria-label="Patient AI care tools" className="rounded-card border border-line bg-surface p-2">
          <ul className="grid grid-cols-2 gap-1 lg:grid-cols-1">
            {TOOLS.map((tool) => {
              const Icon = tool.icon
              const active = activeTool === tool.id
              return (
                <li key={tool.id} className="min-w-0">
                  <button
                    type="button"
                    onClick={() => switchTool(tool.id)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[44px] w-full items-center gap-2.5 rounded-control px-3 text-left text-[14px] font-semibold transition-colors ${
                      active ? 'bg-primary-light text-primary' : 'text-ink hover:bg-subtle'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span className="min-w-0 leading-snug">{tool.label}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </nav>

        <section className="rounded-card border border-line bg-surface p-5 sm:p-6">
          <h2 className="text-[20px] font-bold leading-[1.25] text-ink">{currentTool.label}</h2>
          <p className="mt-1 text-[14px] text-body">{currentTool.desc}</p>

          {error && (
            <p role="alert" className="mt-4 rounded-control bg-error-light px-3.5 py-2.5 text-[14px] text-error">
              {error}
            </p>
          )}

          {/* 1. Guided Intake */}
          {activeTool === 'intake' && (
            <div className="mt-5">
              {intakeMessages.length > 0 && (
                <div className="mb-4 space-y-2.5 rounded-control border border-line bg-subtle p-4">
                  {intakeMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                      <p
                        className={`max-w-[85%] rounded-card px-3.5 py-2.5 text-[14px] leading-[1.5] ${
                          msg.role === 'user' ? 'bg-primary-light text-ink' : 'border border-line bg-surface text-body'
                        }`}
                      >
                        {msg.content}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={handleIntakeSubmit} className="space-y-3">
                <label htmlFor="intake-msg" className={labelCls}>
                  Tell us who needs help and what you are noticing
                </label>
                <textarea
                  id="intake-msg"
                  rows={3}
                  value={intakeInput}
                  onChange={(e) => setIntakeInput(e.target.value)}
                  placeholder="For example: My 4-year-old speaks only a few words and we prefer Hindi or English."
                  className={`${fieldCls} resize-y`}
                />
                <div className="flex flex-wrap gap-2">
                  <button type="submit" disabled={loading || !intakeInput.trim()} className={primaryBtn}>
                    {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                    {loading ? 'Thinking...' : 'Get guidance'}
                  </button>
                  {intakeMessages.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setIntakeMessages([])
                        setIntakeResult(null)
                      }}
                      className={secondaryBtn}
                    >
                      Start over
                    </button>
                  )}
                </div>
              </form>

              {intakeResult?.extracted_filters && (intakeResult.ready_to_match || concernFromAi(intakeResult.extracted_filters.specialty)) && (
                <div className="mt-5 rounded-control border border-line bg-subtle p-4">
                  <p className="text-[14px] font-semibold text-ink">What we will search for</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-[13px]">
                    {concernLabel(concernFromAi(intakeResult.extracted_filters.specialty)) && (
                      <span className="rounded-sm bg-primary-light px-2.5 py-0.5 font-semibold text-primary">
                        {concernLabel(concernFromAi(intakeResult.extracted_filters.specialty))}
                      </span>
                    )}
                    {intakeResult.extracted_filters.language && (
                      <span className="rounded-sm border border-line bg-surface px-2.5 py-0.5 text-ink">
                        Language: {intakeResult.extracted_filters.language}
                      </span>
                    )}
                    {intakeResult.extracted_filters.city && (
                      <span className="rounded-sm border border-line bg-surface px-2.5 py-0.5 text-ink">
                        City: {intakeResult.extracted_filters.city}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      applyFiltersAndFindDoctors(
                        intakeResult.extracted_filters.specialty,
                        intakeResult.extracted_filters.language,
                        intakeResult.extracted_filters.city,
                      )
                    }
                    className={`${primaryBtn} mt-4`}
                  >
                    Show matching specialists
                  </button>
                </div>
              )}
            </div>
          )}

          {/* 2. Explain my report */}
          {activeTool === 'report' && (
            <form onSubmit={handleReportSubmit} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="pt-rep-file" className={labelCls}>Upload PDF or photo (up to 5 MB)</label>
                  <label className="flex min-h-[44px] cursor-pointer items-center gap-2 rounded-control border border-line-input bg-surface px-3 text-[14px] text-ink hover:bg-subtle">
                    <Upload className="h-4 w-4 text-muted" aria-hidden="true" />
                    <span className="truncate">{reportFile ? reportFile.name : 'Choose a file'}</span>
                    <input
                      id="pt-rep-file"
                      type="file"
                      accept=".pdf,image/png,image/jpeg,image/webp"
                      className="sr-only"
                      onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
                <div>
                  <label htmlFor="pt-rep-lang" className={labelCls}>Preferred language</label>
                  <select id="pt-rep-lang" value={reportLanguage} onChange={(e) => setReportLanguage(e.target.value)} className={fieldCls}>
                    {['English', 'Hindi', 'Bengali', 'Tamil', 'Telugu', 'Marathi', 'Gujarati', 'Kannada', 'Malayalam'].map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="pt-rep-text" className={labelCls}>Or paste lines from your report</label>
                <textarea
                  id="pt-rep-text"
                  rows={4}
                  value={reportText}
                  onChange={(e) => setReportText(e.target.value)}
                  placeholder="Paste any numbers or impression lines from your hearing or speech report..."
                  className={`${fieldCls} resize-y`}
                />
              </div>
              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Reading report...' : 'Explain in plain words'}
              </button>

              {reportResult && (
                <div className="mt-5 space-y-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <p className="text-[12px] font-semibold uppercase tracking-wide text-muted">{reportResult.document_type}</p>
                  {reportResult.patient_explanation && <p className="whitespace-pre-wrap text-body">{reportResult.patient_explanation}</p>}
                  {reportResult.extracted_findings?.length > 0 && (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {reportResult.extracted_findings.map((f, idx) => (
                        <div key={idx} className="rounded-control border border-line bg-surface p-3">
                          <p className="text-[12px] font-semibold text-muted">{f.label}</p>
                          <p className="font-semibold text-ink">{f.value}</p>
                          {f.interpretation && <p className="mt-0.5 text-[13px] text-body">{f.interpretation}</p>}
                        </div>
                      ))}
                    </div>
                  )}
                  {reportResult.questions_for_doctor?.length > 0 && (
                    <div>
                      <h3 className="text-[12px] font-semibold uppercase tracking-wide text-muted">Good questions to ask your specialist</h3>
                      <ul className="mt-1 list-disc space-y-1 pl-5 text-body">
                        {reportResult.questions_for_doctor.map((q, idx) => <li key={idx}>{q}</li>)}
                      </ul>
                    </div>
                  )}
                  <p className="text-[12px] text-muted">{reportResult.disclaimer || 'This explanation is for understanding only and is not a diagnosis.'}</p>
                </div>
              )}
            </form>
          )}

          {/* 3. Home practice helper */}
          {activeTool === 'practice' && (
            <form onSubmit={handlePracticeSubmit} className="mt-5 space-y-4">
              <div>
                <label htmlFor="hp-plan" className={labelCls}>
                  Your specialist&apos;s plan or exercise notes {doctorName ? `(from ${doctorName})` : ''}
                </label>
                <textarea
                  id="hp-plan"
                  rows={4}
                  value={carePlanText}
                  onChange={(e) => setCarePlanText(e.target.value)}
                  placeholder="Paste the summary or exercises your specialist shared after your visit..."
                  className={`${fieldCls} resize-y`}
                />
              </div>
              <div>
                <label htmlFor="hp-q" className={labelCls}>Your question about practicing at home</label>
                <input
                  id="hp-q"
                  type="text"
                  value={practiceQuestion}
                  onChange={(e) => setPracticeQuestion(e.target.value)}
                  placeholder="e.g. How can I make this exercise easier for my child before bedtime?"
                  className={fieldCls}
                />
              </div>
              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Answering...' : 'Ask practice helper'}
              </button>

              {practiceAnswer && (
                <div className="mt-5 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <p className="whitespace-pre-wrap text-body">{practiceAnswer.answer}</p>
                  {practiceAnswer.follow_up_tip && (
                    <p className="text-[13px] text-muted"><span className="font-semibold text-ink">Tip: </span>{practiceAnswer.follow_up_tip}</p>
                  )}
                  {practiceAnswer.should_ask_doctor && (
                    <p className="flex items-start gap-2 rounded-control bg-warning-light px-3 py-2 text-[13px] text-warning-text">
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      Please check this directly with your specialist before changing your exercises.
                    </p>
                  )}
                </div>
              )}
            </form>
          )}

          {/* 4. Quick self-check */}
          {activeTool === 'screening' && (
            <form onSubmit={handleScreeningSubmit} className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="sc-track" className={labelCls}>What would you like to check?</label>
                  <select
                    id="sc-track"
                    value={track}
                    onChange={(e) => {
                      setTrack(e.target.value)
                      setAnswers({})
                      setScreeningResult(null)
                    }}
                    className={fieldCls}
                  >
                    {Object.entries(SCREENING_TRACKS).map(([id, cfg]) => (
                      <option key={id} value={id}>{cfg.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="sc-age" className={labelCls}>Age (optional)</label>
                  <input id="sc-age" type="number" min="0" max="120" value={subjectAge} onChange={(e) => setSubjectAge(e.target.value)} className={fieldCls} />
                </div>
              </div>

              <div className="space-y-3">
                {SCREENING_TRACKS[track].questions.map((q) => (
                  <fieldset key={q.id} className="rounded-control border border-line bg-subtle p-3.5">
                    <legend className="float-left mb-2.5 w-full text-[14px] font-medium text-ink">{q.text}</legend>
                    <div className="clear-both flex flex-wrap gap-2">
                      {['Yes, often', 'Sometimes', 'No', 'Not sure'].map((opt) => {
                        const selected = answers[q.id] === opt
                        return (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                            className={`min-h-[44px] rounded-control border px-3 text-[14px] font-semibold transition-colors ${
                              selected
                                ? 'border-primary bg-primary-light text-primary'
                                : 'border-line-strong bg-surface text-ink hover:bg-subtle'
                            }`}
                          >
                            {opt}
                          </button>
                        )
                      })}
                    </div>
                  </fieldset>
                ))}
              </div>

              <div>
                <label htmlFor="sc-notes" className={labelCls}>Anything else to add? (optional)</label>
                <textarea id="sc-notes" rows={2} value={screeningNotes} onChange={(e) => setScreeningNotes(e.target.value)} className={`${fieldCls} resize-y`} />
              </div>

              <button type="submit" disabled={loading} className={primaryBtn}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {loading ? 'Reviewing answers...' : 'See guidance'}
              </button>

              {screeningResult && (
                <div className="mt-5 space-y-3 rounded-control border border-line bg-subtle p-4 text-[14px]">
                  <p className="text-[15px] font-semibold text-ink">
                    Suggested specialist: <span className="text-primary">{specialtyName(screeningResult.suggested_specialist)}</span>
                  </p>
                  <p className="text-body">{screeningResult.summary}</p>
                  {screeningResult.recommended_next_steps?.length > 0 && (
                    <ul className="list-disc space-y-1 pl-5 text-body">
                      {screeningResult.recommended_next_steps.map((s, idx) => <li key={idx}>{s}</li>)}
                    </ul>
                  )}
                  <button
                    type="button"
                    onClick={() => applyFiltersAndFindDoctors(screeningResult.suggested_filter_tab, '', '')}
                    className={primaryBtn}
                  >
                    Browse matching specialists
                  </button>
                  <p className="text-[12px] text-muted">{screeningResult.disclaimer || 'This check is not a medical diagnosis. Please consult a qualified clinician.'}</p>
                </div>
              )}
            </form>
          )}
        </section>
      </div>
    </div>
  )
}
