'use client'

import { useState } from 'react'
import { Compass, FileSearch, BookOpenCheck, ClipboardCheck, Loader2, Sparkles, ArrowRight } from 'lucide-react'
import {
  runGuidedIntake,
  explainMedicalReport,
  askPracticeAssistant,
  evaluateScreening,
} from '@/lib/ircAiApi'
import { usePatientStore } from '@/store/usePatientStore'

const PATIENT_TOOLS = [
  { id: 'intake', label: 'Find Right Specialist', icon: Compass },
  { id: 'report', label: 'Explain My Report', icon: FileSearch },
  { id: 'practice', label: 'Home Practice Helper', icon: BookOpenCheck },
  { id: 'screening', label: 'Quick Self-Check', icon: ClipboardCheck },
]

const SCREENING_QUESTIONS = {
  adult_hearing: [
    { id: 'q1', q: 'Do you find it hard to follow conversations in noisy restaurants or meetings?' },
    { id: 'q2', q: 'Do you often ask people to repeat themselves or turn up the TV volume?' },
    { id: 'q3', q: 'Have you noticed ringing or buzzing in your ears (tinnitus)?' },
  ],
  child_speech: [
    { id: 'q1', q: 'Does your child combine words or form sentences expected for their age?' },
    { id: 'q2', q: 'Do family members or teachers find it hard to understand your child’s speech?' },
    { id: 'q3', q: 'Does your child respond consistently when their name is called?' },
  ],
  adult_speech: [
    { id: 'q1', q: 'Do you experience stuttering, slurring, or difficulty pronouncing certain sounds?' },
    { id: 'q2', q: 'Do you feel vocal strain or fatigue after speaking for long periods?' },
    { id: 'q3', q: 'Has this difficulty been present for more than a few weeks?' },
  ],
}

export default function PatientAITools() {
  const setActiveTab = usePatientStore((s) => s.setActiveTab)
  const setSearchQuery = usePatientStore((s) => s.setSearchQuery)
  const isAuthed = usePatientStore((s) => s.isAuthed)

  const [activeTool, setActiveTool] = useState('intake')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState(null)

  // Intake
  const [intakeInput, setIntakeInput] = useState('I am 31 in Mumbai and have trouble understanding speech in noisy restaurants and meetings. I prefer English or Hindi.')
  const [intakeCity, setIntakeCity] = useState('Mumbai')
  const [intakeLang, setIntakeLang] = useState('English')

  // Report explainer
  const [reportFile, setReportFile] = useState(null)
  const [reportText, setReportText] = useState('Right Ear PTA: 35 dB HL. Left Ear PTA: 32 dB HL. Mild high-frequency dip at 4-8 kHz.')
  const [reportLang, setReportLang] = useState('English')

  // Practice assistant
  const [carePlan, setCarePlan] = useState(
    '1. Keep a daily 5-minute listening diary noting challenging noisy situations.\n2. Sit facing speakers with your back to background noise during group conversations.\n3. Complete 10 minutes daily auditory focus practice.'
  )
  const [practiceQuestion, setPracticeQuestion] = useState('How should I do the daily listening diary and how long should it take?')

  // Screening
  const [track, setTrack] = useState('adult_hearing')
  const [subjectAge, setSubjectAge] = useState('31')
  const [answers, setAnswers] = useState({ q1: 'Often', q2: 'Sometimes', q3: 'Rarely' })

  const selectTool = (id) => {
    setActiveTool(id)
    setError('')
    setResult(null)
  }

  const runAction = async (fn) => {
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const res = await fn()
      setResult(res)
    } catch (err) {
      setError(err?.message || 'Could not reach the AI service. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  const jumpToDoctors = (specialtyTab, cityFilter) => {
    const queryParts = []
    if (cityFilter) queryParts.push(cityFilter)
    if (specialtyTab === 'AUDIOLOGIST') queryParts.push('Audiologist')
    else if (specialtyTab === 'SPEECH_THERAPIST' || specialtyTab === 'CHILD_SPEECH' || specialtyTab === 'ADULT_SPEECH') {
      queryParts.push('Speech')
    }
    if (queryParts.length > 0 && typeof setSearchQuery === 'function') {
      setSearchQuery(queryParts[0])
    }
    setActiveTab('FIND_SPECIALIST')
  }

  const inputCls = 'w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-primary-blue focus:outline-none'
  const btnCls =
    'inline-flex items-center justify-center gap-2 rounded-lg bg-primary-blue px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50'

  const data = result?.data

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {PATIENT_TOOLS.map((t) => {
          const Icon = t.icon
          const active = activeTool === t.id
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => selectTool(t.id)}
              className={`inline-flex items-center gap-2 rounded-lg border px-3.5 py-2 text-sm font-medium transition-colors ${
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

      <div className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6 shadow-sm space-y-4">
        {activeTool === 'intake' && (
          <>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Guided Intake & Smart Doctor Matching</h3>
              <p className="text-sm text-gray-600">Describe what you or your child need help with and we will recommend matching specialists.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Your City</label>
                <input value={intakeCity} onChange={(e) => setIntakeCity(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Preferred Language</label>
                <input value={intakeLang} onChange={(e) => setIntakeLang(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Tell us about your concern</label>
              <textarea rows={3} value={intakeInput} onChange={(e) => setIntakeInput(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading || !intakeInput.trim()}
              onClick={() =>
                runAction(() =>
                  runGuidedIntake({
                    messages: [{ role: 'user', content: intakeInput }],
                    patient_city: intakeCity || undefined,
                    patient_language: intakeLang || undefined,
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Find Matching Specialists
            </button>
          </>
        )}

        {activeTool === 'report' && (
          <>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Audiogram & Medical Report Explainer</h3>
              <p className="text-sm text-gray-600">Upload a JPG, PNG, or PDF report (or paste text) for a plain-language explanation and questions to ask your doctor.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Upload Report (JPG, PNG, PDF)</label>
                <input
                  type="file"
                  accept="image/jpeg,image/png,application/pdf"
                  onChange={(e) => setReportFile(e.target.files?.[0] || null)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Language</label>
                <select value={reportLang} onChange={(e) => setReportLang(e.target.value)} className={inputCls}>
                  {['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Bengali'].map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Or Paste Report Text</label>
              <textarea rows={3} value={reportText} onChange={(e) => setReportText(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading || (!reportFile && !reportText.trim()) || !isAuthed}
              onClick={() =>
                runAction(() =>
                  explainMedicalReport({
                    file: reportFile,
                    reportText,
                    audience: 'patient',
                    preferredLanguage: reportLang,
                    role: 'patient',
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Explain My Report
            </button>
          </>
        )}

        {activeTool === 'practice' && (
          <>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Doctor-Grounded Home Practice Assistant</h3>
              <p className="text-sm text-gray-600">Ask questions strictly grounded in your doctor&apos;s approved care plan and home exercises.</p>
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Your Doctor&apos;s Approved Care Plan</label>
              <textarea rows={3} value={carePlan} onChange={(e) => setCarePlan(e.target.value)} className={inputCls} />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-700">Your Question</label>
              <input value={practiceQuestion} onChange={(e) => setPracticeQuestion(e.target.value)} className={inputCls} />
            </div>
            <button
              type="button"
              disabled={loading || !carePlan.trim() || !practiceQuestion.trim() || !isAuthed}
              onClick={() =>
                runAction(() =>
                  askPracticeAssistant({
                    question: practiceQuestion,
                    approved_care_plan: carePlan,
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Ask Practice Helper
            </button>
          </>
        )}

        {activeTool === 'screening' && (
          <>
            <div>
              <h3 className="text-lg font-semibold text-gray-900">Non-Diagnostic Self-Check</h3>
              <p className="text-sm text-gray-600">Answer 3 quick questions to see whether an Audiologist or Speech Therapist is the best starting point.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Check Type</label>
                <select value={track} onChange={(e) => setTrack(e.target.value)} className={inputCls}>
                  <option value="adult_hearing">Adult Hearing Check</option>
                  <option value="child_speech">Child Speech Milestones</option>
                  <option value="adult_speech">Adult Speech & Voice Check</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-gray-700">Age</label>
                <input type="number" value={subjectAge} onChange={(e) => setSubjectAge(e.target.value)} className={inputCls} />
              </div>
            </div>
            <div className="space-y-3">
              {SCREENING_QUESTIONS[track].map((item) => (
                <div key={item.id} className="rounded-lg border border-gray-200 p-3">
                  <div className="text-sm font-medium text-gray-800">{item.q}</div>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {['Never', 'Rarely', 'Sometimes', 'Often'].map((opt) => (
                      <button
                        key={opt}
                        type="button"
                        onClick={() => setAnswers((prev) => ({ ...prev, [item.id]: opt }))}
                        className={`rounded-md border px-3 py-1 text-xs font-medium ${
                          answers[item.id] === opt
                            ? 'border-primary-blue bg-blue-50 text-primary-blue'
                            : 'border-gray-200 text-gray-600 hover:bg-gray-50'
                        }`}
                      >
                        {opt}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={() =>
                runAction(() =>
                  evaluateScreening({
                    track,
                    subject_age: subjectAge ? Number(subjectAge) : undefined,
                    answers: SCREENING_QUESTIONS[track].map((item) => ({
                      question_id: item.id,
                      question: item.q,
                      answer: answers[item.id] || 'Sometimes',
                    })),
                  })
                )
              }
              className={btnCls}
            >
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              See Guidance
            </button>
          </>
        )}

        {error && (
          <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {data && (
          <div className="rounded-xl border border-blue-100 bg-blue-50/40 p-4 space-y-3 text-sm">
            {activeTool === 'intake' && (
              <>
                <p className="text-gray-900">{data.reply}</p>
                {data.recommended_doctors?.length > 0 && (
                  <div className="space-y-2">
                    <div className="text-xs font-semibold uppercase text-primary-blue">Recommended Specialists</div>
                    {data.recommended_doctors.map((d, i) => (
                      <div key={i} className="rounded-lg bg-white p-3 border border-gray-200">
                        <div className="font-semibold text-gray-900">{d.name}</div>
                        <p className="text-xs text-gray-600 mt-0.5">{d.match_reason}</p>
                      </div>
                    ))}
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => jumpToDoctors(data.extracted_filters?.specialty, data.extracted_filters?.city)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-blue hover:underline"
                >
                  Browse matching doctors <ArrowRight className="h-4 w-4" />
                </button>
              </>
            )}

            {activeTool === 'report' && (
              <>
                <div className="font-semibold text-gray-900">{data.document_type}</div>
                {data.patient_explanation && <p className="rounded-lg bg-white p-3 border border-gray-200 text-gray-800">{data.patient_explanation}</p>}
                {data.questions_for_doctor?.length > 0 && (
                  <div className="rounded-lg bg-white p-3 border border-gray-200">
                    <div className="text-xs font-semibold uppercase text-primary-blue">Questions to Ask Your Doctor</div>
                    <ul className="mt-1 list-disc pl-5 space-y-1 text-gray-800">
                      {data.questions_for_doctor.map((q, i) => <li key={i}>{q}</li>)}
                    </ul>
                  </div>
                )}
                {data.disclaimer && <p className="text-xs text-gray-500">{data.disclaimer}</p>}
              </>
            )}

            {activeTool === 'practice' && (
              <>
                <p className="rounded-lg bg-white p-3 border border-gray-200 text-gray-800">{data.answer}</p>
                {data.should_ask_doctor && (
                  <p className="rounded-lg bg-amber-50 border border-amber-200 p-2.5 text-xs font-medium text-amber-900">
                    This goes beyond your saved care plan—please message your doctor directly for guidance.
                  </p>
                )}
                {data.follow_up_tip && <p className="text-xs text-gray-600">Tip: {data.follow_up_tip}</p>}
              </>
            )}

            {activeTool === 'screening' && (
              <>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-primary-blue px-3 py-1 text-xs font-semibold text-white">
                    Suggested Specialist: {data.suggested_specialist}
                  </span>
                </div>
                <p className="text-gray-800">{data.summary}</p>
                {data.recommended_next_steps?.length > 0 && (
                  <ul className="list-disc pl-5 space-y-1 text-gray-700">
                    {data.recommended_next_steps.map((s, i) => <li key={i}>{s}</li>)}
                  </ul>
                )}
                <button
                  type="button"
                  onClick={() => jumpToDoctors(data.suggested_filter_tab)}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary-blue hover:underline"
                >
                  Find {data.suggested_specialist}s <ArrowRight className="h-4 w-4" />
                </button>
                {data.disclaimer && <p className="text-xs text-gray-500">{data.disclaimer}</p>}
              </>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
