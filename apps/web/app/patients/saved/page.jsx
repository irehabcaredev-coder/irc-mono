'use client'

import { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import Header from '@/components/patients/Header'
import Sidebar from '@/components/patients/Sidebar'
import DoctorCard from '@/components/patients/DoctorCard'
import AuthModal from '@/components/patients/AuthModal'
import DoctorProfile from '@/components/patients/DoctorProfile'
import RequestAppointmentDialog from '@/components/patients/RequestAppointmentDialog'
import { useRouter } from 'next/navigation'
import { usePatientActivity } from '@/hooks/usePatientActivity'
import { usePatientStore } from '@/store/usePatientStore'
import { fetchSavedDoctors } from '@/lib/patientApi'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { patientViewUrl } from '@/lib/patientViews'

export default function SavedDoctorsPage() {
  const { isAuthed, patientProfile } = usePatientStore()
  const viewedDoctors = usePatientStore((state) => state.viewedDoctors)
  const setSavedDoctorIds = usePatientStore((state) => state.setSavedDoctorIds)
  const patientId = patientProfile?.patientId
  const router = useRouter()
  const setActiveTab = usePatientStore((state) => state.setActiveTab)
  const { stage } = usePatientActivity()
  const [hydrated, setHydrated] = useState(false)

  useEffect(() => setHydrated(true), [])
  useEffect(() => {
    if (!hydrated) return
    if (!isAuthed) router.push('/login')
  }, [hydrated, isAuthed, router])

  // Fetch saved doctors from API (only if patient is authenticated)
  const { data: savedDoctorsResponse, isLoading: isLoadingSaved } = useQuery({
    queryKey: ['savedDoctors', patientId],
    queryFn: async () => {
      if (!patientId) return { data: [], count: 0 }
      const response = await fetchSavedDoctors(patientId)
      return response
    },
    enabled: !!patientId && isAuthed,
  })

  // Fetch all doctors for recently viewed section
  const { data: apiDoctorsResponse, isLoading: isLoadingAll } = useQuery({
    queryKey: ['allDoctors'],
    queryFn: async () => {
      const response = await fetchAllDoctors({ limit: 50 })
      return response.data || []
    },
  })

  // Transform saved doctors from API to card format
  const savedDoctors = (savedDoctorsResponse?.data || []).map(transformApiDoctorToCard).filter(Boolean)

  useEffect(() => {
    if (Array.isArray(savedDoctorsResponse?.data)) {
      setSavedDoctorIds(savedDoctors.map((d) => d.id))
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [savedDoctorsResponse])

  if (!hydrated || !isAuthed) return null

  // Transform all doctors for recently viewed
  const allDoctors = (apiDoctorsResponse || []).map(transformApiDoctorToCard).filter(Boolean)
  const viewedDoctorsList = allDoctors.filter((doctor) => viewedDoctors.includes(doctor.id))

  const isLoading = isLoadingSaved || isLoadingAll

  const empty = (text, cta) => (
    <div className="rounded-card border border-line bg-surface p-6 text-center sm:p-8">
      <p className="text-[15px] text-body">{text}</p>
      {cta}
    </div>
  )

  const skeleton = (
    <div className="space-y-4" aria-busy="true" aria-label="Loading">
      {[1, 2].map((i) => (
        <div key={i} className="h-[200px] animate-pulse rounded-card border border-line bg-subtle" />
      ))}
    </div>
  )

  return (
    <div className="min-h-screen bg-page">
      <Header />
      <Sidebar />
      <AuthModal />
      <DoctorProfile />
      <RequestAppointmentDialog />

      <main className="pb-28 pt-16 lg:pb-0 lg:pl-64">
        <div className="mx-auto max-w-[920px] px-4 pb-16 pt-8 sm:px-6 lg:px-8">
          <section aria-labelledby="saved-title">
            <h1 id="saved-title" className="text-[28px] font-bold leading-[1.2] text-ink sm:text-[32px]">
              Saved specialists
            </h1>
            <div className="mt-6">
              {isLoading ? (
                skeleton
              ) : savedDoctors.length > 0 ? (
                <div className="space-y-4">
                  {savedDoctors.map((doctor) => (
                    <DoctorCard key={doctor.id} doctor={doctor} />
                  ))}
                </div>
              ) : (
                empty(
                  'You have not saved any specialists yet. Tap the bookmark on a specialist to keep them here.',
                  <button
                    type="button"
                    onClick={() => {
                      const tab = stage === 'ACTIVE' ? 'FIND_SPECIALIST' : 'DASHBOARD'
                      setActiveTab(tab)
                      router.push(patientViewUrl(tab))
                    }}
                    className="mt-4 min-h-[48px] rounded-control bg-primary px-6 text-[14px] font-semibold text-white transition-colors hover:bg-primary-hover active:bg-primary-pressed"
                  >
                    Find a specialist
                  </button>,
                )
              )}
            </div>
          </section>

          {(isLoading || viewedDoctorsList.length > 0) && (
            <section aria-labelledby="viewed-title" className="mt-12">
              <h2 id="viewed-title" className="text-[20px] font-semibold text-ink">
                Recently viewed
              </h2>
              <div className="mt-4">
                {isLoading ? (
                  skeleton
                ) : (
                  <div className="space-y-4">
                    {viewedDoctorsList.map((doctor) => (
                      <DoctorCard key={doctor.id} doctor={doctor} />
                    ))}
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}
