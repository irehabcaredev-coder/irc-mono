'use client'

import { useRouter } from 'next/navigation'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, MapPin } from 'lucide-react'
import { fetchAllDoctors } from '@/lib/doctorApi'
import { transformApiDoctorToCard } from '@/lib/dataTransformers'
import { usePatientStore } from '@/store/usePatientStore'

const SPECIALTY_LABEL = {
  both: 'Audiologist and speech therapist',
  audiologist: 'Audiologist',
  'speech therapist': 'Speech therapist',
  speech_therapist: 'Speech therapist',
}

const specialtyLabel = (specialty = '') => SPECIALTY_LABEL[specialty.trim().toLowerCase()] || specialty

const VISIBLE = 15 // five full rows of three

// "Dr. Meera Nair" -> "MN". Titles are skipped so every avatar is made of the person's own initials.
const initials = (name = '') =>
  name
    .replace(/^(dr|prof)\.?\s+/i, '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('')

// Join only the parts that exist and never repeat one ("Hyderabad, Hyderabad")
const location = (doctor) => {
  const parts = [doctor.locality, doctor.city].map((p) => (p || '').trim()).filter(Boolean)
  return [...new Set(parts)].join(', ') || 'Available online'
}

const experience = (years) => (years ? `${years} ${years === 1 ? 'year' : 'years'}’ experience` : null)

// A listing needs at least a real-looking name and a city to be worth showing on the front page
const isPresentable = (doctor) => (doctor.name || '').trim().length >= 3 && (doctor.city || '').trim().length > 0

export default function BestDoctors() {
  const router = useRouter()
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const openAuthModal = usePatientStore((state) => state.openAuthModal)
  const openProfileDrawer = usePatientStore((state) => state.openProfileDrawer)

  const { data, isLoading } = useQuery({
    queryKey: ['landingTopDoctors'],
    queryFn: async () => {
      const response = await fetchAllDoctors({ page: 1, limit: 30, sortBy: 'experience_desc', verified: true })
      const docs = Array.isArray(response) ? response : response?.data || []
      return docs.map(transformApiDoctorToCard).filter(Boolean).filter(isPresentable).slice(0, VISIBLE)
    },
  })

  const doctors = data || []

  const goToDoctor = (doctor) => {
    if (!isAuthed) {
      openAuthModal('login', { type: 'PROFILE', doctorId: doctor.id }) // remembered, and replayed after they sign in
      router.push('/login')
      return
    }
    openProfileDrawer(doctor.id)
    router.push('/patients')
  }

  return (
    <section className="bg-surface px-4 py-14 sm:px-6 lg:px-8 lg:py-20" aria-labelledby="our-doctors">
      <div className="mx-auto max-w-[1160px]">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h2 id="our-doctors" className="text-[24px] font-semibold leading-[1.3] text-ink">
            Our doctors
          </h2>
          <button
            onClick={() => router.push('/patients')}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-control px-2 text-[14px] font-semibold text-primary hover:text-primary-hover"
          >
            View all doctors <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {isLoading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading doctors">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-[152px] animate-pulse rounded-card border border-line bg-subtle" />
            ))}
          </div>
        ) : doctors.length === 0 ? (
          <p className="text-[15px] text-body">No doctors to show right now. Please check back soon.</p>
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {doctors.map((doctor) => (
              <li key={doctor.id}>
                <button
                  onClick={() => goToDoctor(doctor)}
                  className="flex h-full w-full flex-col rounded-card border border-line bg-surface p-5 text-left transition-colors hover:border-line-strong hover:bg-subtle"
                >
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-primary-light font-heading text-[16px] font-semibold text-primary"
                      aria-hidden="true"
                    >
                      {initials(doctor.name)}
                    </span>
                    <span className="min-w-0">
                      <span className="block truncate text-[18px] font-semibold leading-[1.35] text-ink">{doctor.name}</span>
                      <span className="block text-[14px] leading-[1.4] text-body">
                        {specialtyLabel(doctor.specialty)}
                      </span>
                    </span>
                  </div>
                  <span className="mt-4 flex items-center gap-1.5 text-[14px] text-body">
                    <MapPin className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                    <span className="truncate">{location(doctor)}</span>
                  </span>
                  {experience(doctor.experienceYears) && (
                    <span className="mt-1 text-[14px] text-body tabular">{experience(doctor.experienceYears)}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  )
}
