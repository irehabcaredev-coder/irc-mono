'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, MessageCircle, Phone } from 'lucide-react'
import { useDoctorStore } from '@/store/useDoctorStore'
import { fetchMyPatient } from '@/lib/doctorApi'
import { listFiles } from '@/lib/fileApi'
import SharedFiles from '@/components/doctor/SharedFiles'
import Avatar from '@/components/Avatar'
import DoctorAITools from '@/components/doctor/DoctorAITools'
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
  const [isHydrated, setIsHydrated] = useState(false)
  const queryClient = useQueryClient()
  const [scheduling, setScheduling] = useState(false)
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
                <div className="flex items-start gap-4">
                  <Avatar src={patient.profileImageUrl} name={patient.name || 'Patient'} fallback="P" size="xl" />
                  <div className="min-w-0 flex-1">
                    <h1 className="text-[26px] font-bold leading-[1.2] text-ink">{patient.name || 'Patient'}</h1>
                    {facts && <p className="mt-1 text-[15px] text-body">{facts}</p>}
                    {(patient.issues || []).length > 0 && <p className="mt-1 text-[14px] text-muted">Needs help with: {patient.issues.join(', ')}</p>}
                    {patient.phone ? (
                      <p className="mt-2 text-[14px] text-body tabular">{patient.phone}</p>
                    ) : (
                      <p className="mt-2 text-[13px] text-muted">Phone number not shared.</p>
                    )}
                  </div>
                </div>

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
              </section>

              {data.request && (
                <section aria-label="Appointment request" className="mt-6 rounded-card border border-line bg-surface p-5">
                  <h2 className="text-[16px] font-semibold text-ink">
                    Asked for an appointment · <span className="font-normal text-muted">{timeAgo(data.request.requestedAt)}</span>
                  </h2>
                  {data.request.note ? <p className="mt-2 rounded-control bg-subtle px-3 py-2 text-[14px] text-body">&ldquo;{data.request.note}&rdquo;</p> : <p className="mt-1 text-[14px] text-muted">No note.</p>}
                  {data.request.waiting && <p className="mt-2 text-[13px] text-muted">Waiting for you to schedule a time.</p>}
                </section>
              )}

              <DoctorAITools key={patient.id} patient={patient} request={data.request} appointments={past} />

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
