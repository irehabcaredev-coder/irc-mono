'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Download, Loader2, MessageCircle, Phone, Sparkles } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchMyPatient } from '@/lib/doctorApi'
import { listFiles } from '@/lib/fileApi'
import { downloadProgressReportPdf, generatePreVisitBrief, qualifyLead, triggerBlobDownload } from '@/lib/ircAiApi'
import SharedFiles from '@/components/doctor/SharedFiles'
import { whatsappUrl } from '@/lib/phone'
import { useAppointmentActions } from '@/hooks/useAppointmentActions'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorAppointmentCard from '@/components/doctor/DoctorAppointmentCard'
import ScheduleMeetingModal from '@/components/doctor/ScheduleMeetingModal'
import { timeAgo } from '@/components/doctor/AttentionList'

const secondary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control border border-line-strong bg-surface px-4 text-[14px] font-semibold text-ink transition-colors hover:bg-subtle'
const primary =
  'inline-flex min-h-[44px] items-center justify-center gap-2 rounded-control bg-primary px-5 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed'

const title = (g) => (g ? g.charAt(0) + g.slice(1).toLowerCase().replace(/_/g, ' ') : null)
const dayHeading = (iso) => new Date(iso).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

export default function PatientPage() {
  const { id } = useParams()
  const router = useRouter()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const doctorProfile = useDoctorStore((state) => state.doctorProfile)
  const [isHydrated, setIsHydrated] = useState(false)
  const queryClient = useQueryClient()
  const [scheduling, setScheduling] = useState(false)
  const [briefLoading, setBriefLoading] = useState(false)
  const [briefData, setBriefData] = useState(null)
  const [pdfLoading, setPdfLoading] = useState(false)
  const [qualifyLoading, setQualifyLoading] = useState(false)
  const [qualifyData, setQualifyData] = useState(null)
  const [aiError, setAiError] = useState('')
  const { cardProps, host, error, openThread } = useAppointmentActions()

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated) return
    if (!doctorAuth.isAuthed) router.push('/auth')
    else if (!doctorAuth.isOnboarded) router.push('/onboarding')
  }, [doctorAuth, router, isHydrated])

  const { data, isLoading, error: loadError } = useQuery({
    queryKey: ['doctorPatient', doctorAuth.doctorId, id],
    queryFn: () => fetchMyPatient(id),
    select: (r) => r?.data,
    enabled: !!doctorAuth.doctorId,
    retry: false,
  })

  const { data: files = [] } = useQuery({
    queryKey: ['doctorPatient', doctorAuth.doctorId, id, 'files'],
    queryFn: () => listFiles(id, { asPatient: false }),
    select: (r) => r?.data || [],
    enabled: !!doctorAuth.doctorId && !!data?.patient,
    refetchInterval: 30000,
  })

  if (!isHydrated || !doctorAuth.isAuthed) return null

  const patient = data?.patient
  const now = Date.now()
  const ended = (a) => new Date(a.scheduledEnd || a.scheduledAt).getTime() <= now || a.status === 'CANCELLED'
  const upcoming = (data?.appointments || []).filter((a) => !ended(a)).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))
  const past = (data?.appointments || []).filter(ended) // the API sends newest first
  const facts = patient ? [patient.age ? `${patient.age} years` : null, title(patient.gender), patient.city].filter(Boolean).join(' · ') : ''
  const summarizedSessions = past
    .filter((a) => (a.summary || a.prescription || '').trim().length >= 3)
    .map((a) => ({
      session_date: new Date(a.scheduledAt).toISOString().slice(0, 10),
      summary: [a.summary, a.prescription && `Prescription: ${a.prescription}`].filter(Boolean).join('\n'),
      milestones: [],
      goals_addressed: [],
    }))

  const handleGenerateBrief = async () => {
    if (!patient) return
    setBriefLoading(true)
    setAiError('')
    try {
      const res = await generatePreVisitBrief({
        patient_name: patient.name || null,
        patient_age: patient.age || null,
        patient_gender: patient.gender || null,
        patient_city: patient.city || null,
        patient_issues: patient.issues || [],
        appointment_request_note: data?.request?.note || null,
        prior_session_summaries: past.map((a) => a.summary).filter(Boolean).slice(0, 5),
      })
      setBriefData(res?.data || res)
    } catch (err) {
      setAiError(err?.message || 'Could not generate a pre-visit brief right now.')
    } finally {
      setBriefLoading(false)
    }
  }

  const handleDownloadProgressPdf = async () => {
    if (!patient || summarizedSessions.length === 0) return
    setPdfLoading(true)
    setAiError('')
    try {
      const { blob, filename } = await downloadProgressReportPdf({
        patient_name: patient.name || 'Patient',
        patient_age: patient.age || null,
        doctor_name: doctorProfile?.basic?.name || 'Doctor',
        specialty: doctorProfile?.professional?.specialty || 'Audiology & Speech Therapy',
        sessions: summarizedSessions,
        overall_goals: patient.issues || [],
      })
      triggerBlobDownload(blob, filename)
    } catch (err) {
      setAiError(err?.message || 'Could not build the progress PDF right now.')
    } finally {
      setPdfLoading(false)
    }
  }

  const handleQualifyRequest = async () => {
    if (!patient) return
    setQualifyLoading(true)
    setAiError('')
    try {
      const res = await qualifyLead({
        doctor: {
          id: doctorAuth.doctorId || 'current-doctor',
          name: doctorProfile?.basic?.name || 'Doctor',
          specialty: doctorProfile?.professional?.specialty || 'Audiology & Speech Therapy',
          languages: doctorProfile?.basic?.languages || ['English'],
          city: doctorProfile?.practice?.city || null,
          years_of_experience: doctorProfile?.professional?.yearsOfExperience || null,
        },
        patient_age: patient.age || null,
        patient_city: patient.city || null,
        patient_issues: patient.issues || [],
        appointment_request_note: data?.request?.note || null,
      })
      setQualifyData(res?.data || res)
    } catch (err) {
      setAiError(err?.message || 'Could not qualify this appointment request right now.')
    } finally {
      setQualifyLoading(false)
    }
  }

  const group = (heading, list) =>
    list.length > 0 && (
      <section aria-label={heading} className="mt-8">
        <h2 className="text-[20px] font-semibold text-ink">{heading}</h2>
        <div className="mt-3 space-y-4">
          {list.map((a) => (
            <div key={a.id}>
              <p className="mb-1 text-[13px] font-medium text-muted tabular">{dayHeading(a.scheduledAt)}</p>
              <DoctorAppointmentCard appointment={a} {...cardProps} />
            </div>
          ))}
        </div>
      </section>
    )

  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <div className="mx-auto max-w-[760px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
          <Link href="/dashboard/patients" className="inline-flex min-h-[44px] items-center gap-2 text-[14px] font-semibold text-primary hover:text-primary-hover">
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Patients
          </Link>

          {isLoading ? (
            <div className="mt-2 h-40 animate-pulse rounded-card border border-line bg-subtle" aria-busy="true" aria-label="Loading" />
          ) : loadError || !patient ? (
            <section className="mt-2 rounded-card border border-line bg-surface p-6 text-center sm:p-10">
              <h1 className="text-[24px] font-bold leading-[1.2] text-ink">We could not find this patient</h1>
              <p className="mt-2 text-[15px] text-body">They may have removed their account, or have not asked you for an appointment.</p>
            </section>
          ) : (
            <>
              <section className="mt-2 rounded-card border border-line bg-surface p-5 sm:p-6">
                <h1 className="text-[26px] font-bold leading-[1.2] text-ink">{patient.name || 'Patient'}</h1>
                {facts && <p className="mt-1 text-[15px] text-body">{facts}</p>}
                {(patient.issues || []).length > 0 && <p className="mt-1 text-[14px] text-muted">Needs help with: {patient.issues.join(', ')}</p>}
                {patient.phone ? (
                  <p className="mt-2 text-[14px] text-body tabular">{patient.phone}</p>
                ) : (
                  <p className="mt-2 text-[13px] text-muted">Phone number not shared.</p>
                )}

                <div className="mt-4 flex flex-wrap gap-2">
                  <button type="button" onClick={() => setScheduling(true)} className={primary}>
                    Schedule an appointment
                  </button>
                  <button type="button" onClick={() => openThread(patient, 'notes')} className={secondary}>
                    Notes
                  </button>
                  <button type="button" onClick={() => openThread(patient, 'files')} className={secondary}>
                    Reports
                  </button>
                  <button type="button" onClick={handleGenerateBrief} disabled={briefLoading} className={secondary}>
                    {briefLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4 text-primary" aria-hidden="true" />}
                    Pre-visit brief
                  </button>
                  {summarizedSessions.length > 0 && (
                    <button type="button" onClick={handleDownloadProgressPdf} disabled={pdfLoading} className={secondary}>
                      {pdfLoading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Download className="h-4 w-4" aria-hidden="true" />}
                      Progress PDF
                    </button>
                  )}
                  {patient.phone && (
                    <>
                      <a href={`tel:${patient.phone}`} className={`${secondary} !px-3`} aria-label={`Call ${patient.name || 'patient'}`} title="Call">
                        <Phone className="h-5 w-5 text-primary" aria-hidden="true" />
                      </a>
                      <a href={whatsappUrl(patient.phone)} target="_blank" rel="noopener noreferrer" className={`${secondary} !px-3`} aria-label="WhatsApp" title="WhatsApp">
                        <MessageCircle className="h-5 w-5 text-success" aria-hidden="true" />
                      </a>
                    </>
                  )}
                </div>

                {aiError && (
                  <p role="alert" className="mt-4 rounded-control bg-error-light p-3 text-[14px] text-error">
                    {aiError}
                  </p>
                )}

                {briefData && (
                  <div className="mt-4 rounded-control border border-line bg-subtle p-4 text-[14px]">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-[14px] font-semibold text-ink">AI pre-visit brief</h2>
                      <button type="button" onClick={() => setBriefData(null)} className="text-[12px] font-semibold text-muted hover:text-ink">
                        Hide
                      </button>
                    </div>
                    <p className="mt-2 font-medium text-ink">{briefData.patient_snapshot}</p>
                    <p className="mt-1 text-body">{briefData.reason_for_visit}</p>
                    {briefData.suggested_focus_areas?.length > 0 && (
                      <ul className="mt-2 list-disc space-y-1 pl-5 text-body">
                        {briefData.suggested_focus_areas.map((item, idx) => <li key={idx}>{item}</li>)}
                      </ul>
                    )}
                    <p className="mt-2 text-[12px] text-muted">AI-generated summary. Verify details directly with the patient.</p>
                  </div>
                )}
              </section>

              {data.request && (
                <section aria-label="Appointment request" className="mt-6 rounded-card border border-line bg-surface p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-[16px] font-semibold text-ink">
                      Asked for an appointment · <span className="font-normal text-muted">{timeAgo(data.request.requestedAt)}</span>
                    </h2>
                    <button type="button" onClick={handleQualifyRequest} disabled={qualifyLoading} className="inline-flex min-h-[36px] items-center gap-1.5 rounded-control border border-line-strong bg-surface px-3 text-[13px] font-semibold text-ink hover:bg-subtle disabled:opacity-50">
                      {qualifyLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5 text-primary" aria-hidden="true" />}
                      Qualify request
                    </button>
                  </div>
                  {data.request.note ? <p className="mt-2 rounded-control bg-subtle px-3 py-2 text-[14px] text-body">&ldquo;{data.request.note}&rdquo;</p> : <p className="mt-1 text-[14px] text-muted">No note.</p>}
                  {data.request.waiting && <p className="mt-2 text-[13px] text-muted">Waiting for you to schedule a time.</p>}
                  {qualifyData && (
                    <div className="mt-3 rounded-control border border-line bg-subtle p-3.5 text-[14px]">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-sm bg-primary-light px-2 py-0.5 text-[12px] font-semibold text-primary">
                          Fit score: {qualifyData.score}/10
                        </span>
                        <span className="rounded-sm border border-line bg-surface px-2 py-0.5 text-[12px] font-semibold text-ink">
                          Priority: {qualifyData.priority}
                        </span>
                      </div>
                      <p className="mt-2 text-body">{qualifyData.summary}</p>
                      {qualifyData.gaps?.length > 0 && (
                        <p className="mt-1.5 text-[13px] text-muted">To confirm: {qualifyData.gaps.join(' · ')}</p>
                      )}
                    </div>
                  )}
                </section>
              )}

              {files.length > 0 && (
                <section aria-label="Files" className="mt-6 rounded-card border border-line bg-surface p-5">
                  <SharedFiles files={files} heading="Files shared with you" />
                </section>
              )}

              {error && (
                <p role="alert" className="mt-4 rounded-control bg-error-light p-3 text-[14px] text-error">
                  {error}
                </p>
              )}

              {group('Upcoming', upcoming)}
              {group('Past appointments', past)}
              {data.appointments.length === 0 && <p className="mt-8 text-[15px] text-body">No appointments yet. Use Schedule an appointment above.</p>}
            </>
          )}
        </div>
      </div>

      {host}
      <ScheduleMeetingModal isOpen={scheduling} onClose={() => {
          setScheduling(false)
          // A new appointment changes this page, the list and the dashboard
          for (const key of ['doctorAppointments', 'doctorDashboard', 'doctorPatients', 'doctorPatient']) queryClient.invalidateQueries({ queryKey: [key] })
        }} patientId={patient?.id} patientName={patient?.name} />
    </div>
  )
}
