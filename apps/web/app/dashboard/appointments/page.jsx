'use client'

import { Suspense, useEffect, useMemo, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useDoctorStore } from '@/store/useDoctorStore'
import { useDoctorDashboard } from '@/hooks/useDoctorDashboard'
import DashboardSidebar from '@/components/doctor/DashboardSidebar'
import DoctorCalendar from '@/components/doctor/DoctorCalendar'
import DoctorAppointmentCard from '@/components/doctor/DoctorAppointmentCard'
import { useAppointmentActions } from '@/hooks/useAppointmentActions'

const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()

function AppointmentsContent() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const doctorAuth = useDoctorStore((state) => state.doctorAuth)
  const [isHydrated, setIsHydrated] = useState(false)
  const [selected, setSelected] = useState(startOfDay(new Date()))
  const { cardProps, host, error, openSummary } = useAppointmentActions()
  const { appointments, appointmentsLoading } = useDoctorDashboard('month')

  useEffect(() => setIsHydrated(true), [])
  useEffect(() => {
    if (!isHydrated) return
    if (!doctorAuth.isAuthed) router.push('/auth')
    else if (!doctorAuth.isOnboarded) router.push('/onboarding')
  }, [doctorAuth, router, isHydrated])

  // Arriving from the dashboard's "write a summary" row: jump to that day and open the summary
  const wantedSummary = searchParams.get('summary')
  useEffect(() => {
    if (!wantedSummary || appointments.length === 0) return
    const target = appointments.find((a) => a.id === wantedSummary)
    if (target) {
      setSelected(startOfDay(new Date(target.scheduledAt)))
      openSummary(target)
      router.replace('/dashboard/appointments')
    }
  }, [wantedSummary, appointments, router])

  const dayList = useMemo(
    () => appointments.filter((a) => sameDay(new Date(a.scheduledAt), selected)).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)),
    [appointments, selected],
  )

  // Finished calls from the last two weeks that still have no summary
  const needSummary = useMemo(() => {
    const now = Date.now()
    return appointments
      .filter((a) => a.status !== 'CANCELLED' && !a.summaryUpdatedAt && new Date(a.scheduledEnd).getTime() < now && now - new Date(a.scheduledEnd).getTime() < 14 * 86400000)
      .sort((a, b) => new Date(b.scheduledAt) - new Date(a.scheduledAt))
  }, [appointments])

  if (!isHydrated || !doctorAuth.isAuthed) return null

  const isToday = sameDay(selected, new Date())
  const heading = selected.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <div className="mx-auto max-w-[1180px] px-4 pb-16 pt-4 sm:px-6 lg:px-8 lg:pt-8">
      <h1 className="text-[24px] font-bold leading-[1.2] text-ink sm:text-[28px] lg:text-[32px]">Appointments</h1>
      <p className="mt-1 text-[15px] text-body">Pick a day to see its appointments.</p>

      {needSummary.length > 0 && (
        <div className="mt-4 rounded-card border border-line bg-warning-light p-4" role="status">
          <p className="text-[14px] font-semibold text-warning-text">
            {needSummary.length} finished {needSummary.length === 1 ? 'call has' : 'calls have'} no summary yet
          </p>
          <ul className="mt-2 hidden flex-wrap gap-2 sm:flex">
            {needSummary.slice(0, 4).map((a) => (
              <li key={a.id}>
                <button
                  type="button"
                  onClick={() => {
                    setSelected(startOfDay(new Date(a.scheduledAt)))
                    openSummary(a)
                  }}
                  className="min-h-[44px] rounded-control border border-line-strong bg-surface px-3 text-[14px] font-semibold text-ink hover:bg-subtle"
                >
                  {a.patient?.name || 'Patient'} · {new Date(a.scheduledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => {
              const a = needSummary[0]
              setSelected(startOfDay(new Date(a.scheduledAt)))
              openSummary(a)
            }}
            className="mt-1 min-h-[44px] rounded-control border border-line-strong bg-surface px-3 text-[14px] font-semibold text-ink hover:bg-subtle sm:hidden"
          >
            Write up the latest
          </button>

        </div>
      )}

      <div className="mt-4 grid gap-4 lg:mt-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-6">
        <div className="order-2 lg:order-1">
          <h2 className="text-[18px] font-semibold text-ink">
            {isToday ? 'Today' : heading}
            <span className="ml-2 text-[14px] font-normal text-muted tabular">
              {dayList.length} {dayList.length === 1 ? 'appointment' : 'appointments'}
            </span>
          </h2>
          {isToday && <p className="text-[13px] text-muted">{heading}</p>}

          {error && (
            <p role="alert" className="mt-3 rounded-control bg-error-light p-3 text-[14px] text-error">
              {error}
            </p>
          )}

          <div className="mt-3 space-y-4">
            {appointmentsLoading ? (
              [1, 2].map((i) => <div key={i} className="h-[170px] animate-pulse rounded-card border border-line bg-subtle" aria-busy="true" aria-label="Loading" />)
            ) : dayList.length === 0 ? (
              <div className="rounded-card border border-line bg-surface p-6 text-center">
                <p className="text-[15px] text-body">No appointments on this day.</p>
              </div>
            ) : (
              dayList.map((a) => (
                <DoctorAppointmentCard key={a.id} appointment={a} {...cardProps} />
              ))
            )}
          </div>
        </div>

        <div className="order-1 lg:order-2 lg:sticky lg:top-6 lg:self-start">
          <DoctorCalendar appointments={appointments} selected={selected} onSelect={setSelected} hideList />
        </div>
      </div>

      {host}
    </div>
  )
}

export default function AppointmentsPage() {
  return (
    <div className="min-h-screen bg-page">
      <DashboardSidebar />
      <div className="min-h-screen lg:ml-64">
        <Suspense fallback={null}>
          <AppointmentsContent />
        </Suspense>
      </div>
    </div>
  )
}
