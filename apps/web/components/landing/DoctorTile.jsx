'use client'

import { useRouter } from 'next/navigation'
import { MapPin } from 'lucide-react'
import Avatar from '@/components/Avatar'
import { tidyCase } from '@/lib/doctorDisplay'
import { usePatientStore } from '@/store/usePatientStore'

const SPECIALTY_LABEL = {
  both: 'Audiologist and Speech-Language Pathologist',
  audiologist: 'Audiologist',
  'speech therapist': 'Speech-Language Pathologist',
  speech_therapist: 'Speech-Language Pathologist',
}

const specialtyLabel = (specialty = '') => SPECIALTY_LABEL[specialty.trim().toLowerCase()] || specialty

// Join only the parts that exist and never repeat one ("Hyderabad, Hyderabad")
const location = (doctor) => {
  const parts = [doctor.locality, doctor.city].map((p) => tidyCase(p)).filter(Boolean)
  return [...new Set(parts)].join(', ') || 'Available online'
}

const experience = (years) => (years ? `${years === 1 ? '1 year’s' : `${years} years’`} experience` : null)

// A listing needs at least a real-looking name and a city to be worth showing on the front page
export const isPresentable = (doctor) => (doctor.name || '').trim().length >= 3 && (doctor.city || '').trim().length > 0

/**
 * Opens a specialist the way the home page always has: signed-out visitors go to log in first (the choice is remembered
 * and replayed after they sign in), signed-in patients open the profile on the list page.
 */
export function useOpenDoctor() {
  const router = useRouter()
  const isAuthed = usePatientStore((state) => state.isAuthed)
  const openAuthModal = usePatientStore((state) => state.openAuthModal)
  const openProfileDrawer = usePatientStore((state) => state.openProfileDrawer)
  return (doctor) => {
    if (!isAuthed) {
      openAuthModal('login', { type: 'PROFILE', doctorId: doctor.id })
      router.push('/login')
      return
    }
    openProfileDrawer(doctor.id)
    router.push('/patients')
  }
}

export default function DoctorTile({ doctor, onOpen }) {
  return (
    <button
      onClick={() => onOpen(doctor)}
      className="flex h-full w-full flex-col rounded-card border border-line bg-surface p-5 text-left transition-colors hover:border-line-strong hover:bg-subtle"
    >
      <div className="flex items-center gap-3">
        <Avatar src={doctor.profileImageUrl} name={doctor.name} fallback="DR" size="lg" />
        <span className="min-w-0">
          <span className="block truncate text-[18px] font-semibold leading-[1.35] text-ink">{tidyCase(doctor.name)}</span>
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
  )
}
